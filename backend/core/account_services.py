import re
import secrets
import uuid
from datetime import datetime, timezone

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction

from .auth import Actor, AppError, require_role
from .models import AuditEvent, AuthSession, UserProfile


def _permissions_for_role(role: str) -> list[str]:
    if role == "ADMIN":
        return [
            "Manage all collection points and inventory",
            "Manage all shelter requests and reservations",
            "View all audit records across organisations",
            "Manage users, roles, and operational scopes",
        ]
    if role == "COLLECTION_COORDINATOR":
        return [
            "Manage assigned collection point inventory",
            "Record donations, adjustments, and quarantine",
            "Cancel unpicked reservations at assigned hub",
            "View scoped audit records",
        ]
    if role == "SHELTER_COORDINATOR":
        return [
            "Create and update assigned shelter requests",
            "Acknowledge completed deliveries",
            "View scoped audit records",
        ]
    return [
        "Browse open shelter requests and usable stock",
        "Create reservations and manage own pickups",
        "Mark own pickups picked up or delivered",
        "Cancel own unpicked reservations",
        "View own audit records",
    ]


def _ddb_to_safe_dict(item: dict) -> dict:
    role = str(item.get("role", "VOLUNTEER")).upper()
    return {
        "userId": str(item.get("userId", "")),
        "email": str(item.get("email", "")),
        "emailVerified": bool(item.get("emailVerified", False)),
        "fullName": str(item.get("fullName", "")),
        "displayName": str(item.get("displayName", "")),
        "phone": str(item.get("phone", "")),
        "role": role,
        "organisation": str(item.get("organisation", "FrostLink Relief Network")),
        "scopeId": str(item.get("scopeId", "")),
        "accountStatus": str(item.get("accountStatus", "ACTIVE")),
        "authProvider": str(item.get("authProvider", "cognito")),
        "notificationPrefs": dict(item.get("notificationPrefs") or default_notifications_for_role(role)),
        "permissions": _permissions_for_role(role),
        "createdAt": str(item.get("createdAt", "")),
        "updatedAt": str(item.get("updatedAt", "")),
        "isDemo": False,
    }

SELF_REGISTER_ROLES = {"VOLUNTEER", "COLLECTION_COORDINATOR", "SHELTER_COORDINATOR"}
ALL_ROLES = {"VOLUNTEER", "COLLECTION_COORDINATOR", "SHELTER_COORDINATOR", "ADMIN"}
VALID_STATUSES = {"ACTIVE", "DEACTIVATED"}
PHONE_RE = re.compile(r"^[+0-9()\-\s]{7,24}$")
SPECIAL_CHAR_RE = re.compile(r"[^A-Za-z0-9]")


def _is_strong_password(password: str) -> bool:
    return (
        len(password) >= 10
        and any(c.isupper() for c in password)
        and any(c.islower() for c in password)
        and any(c.isdigit() for c in password)
        and bool(SPECIAL_CHAR_RE.search(password))
    )


def default_notifications_for_role(role: str) -> dict[str, bool]:
    if role == "COLLECTION_COORDINATOR":
        return {
            "newReservations": True,
            "stockChanges": True,
            "cancellations": True,
            "deliveryAcknowledgements": True,
        }
    if role == "SHELTER_COORDINATOR":
        return {
            "allocatedReservations": True,
            "pickupUpdates": True,
            "deliveryCompleted": True,
            "requestFulfilment": True,
        }
    if role == "ADMIN":
        return {
            "newReservations": True,
            "cancellations": True,
            "deliveryCompleted": True,
            "roleChanges": True,
        }
    return {
        "reservationConfirmations": True,
        "conflictAlerts": True,
        "pickupReminders": True,
        "deliveryUpdates": True,
        "cancellations": True,
    }


def signup_user(payload: dict, correlation_id: str) -> tuple[str, dict]:
    email = str(payload.get("email") or "").strip().lower()
    if not email or "@" not in email or len(email) > 180:
        raise AppError(400, "INVALID_EMAIL", "A valid email address is required.")
    password = str(payload.get("password") or "")
    if not _is_strong_password(password):
        raise AppError(
            400,
            "WEAK_PASSWORD",
            "Password must be at least 10 characters and include uppercase, lowercase, a number, and a special character.",
        )
    full_name = str(payload.get("fullName") or "").strip()
    if not full_name or len(full_name) > 120:
        raise AppError(400, "INVALID_NAME", "Full name is required.")
    display_name = str(payload.get("displayName") or full_name.split()[0]).strip()[:80]
    phone = str(payload.get("phone") or "").strip()
    if phone and not PHONE_RE.match(phone):
        raise AppError(400, "INVALID_PHONE", "Phone number format is invalid.")

    # SECURITY: Never allow self-registration as ADMIN.
    role = str(payload.get("role") or "VOLUNTEER").upper()
    if role not in SELF_REGISTER_ROLES:
        raise AppError(
            403,
            "FORBIDDEN_ROLE",
            "Self-registration is limited to Volunteer, Collection Coordinator, or Shelter Coordinator.",
        )

    scope_id = str(payload.get("scopeId") or "").strip()[:64]
    if role == "VOLUNTEER":
        scope_id = ""

    if UserProfile.objects.filter(email=email).exists():
        raise AppError(409, "EMAIL_EXISTS", "An account with this email already exists.")

    user_id = f"usr-{uuid.uuid4().hex[:10]}"
    with transaction.atomic():
        user = UserProfile.objects.create(
            user_id=user_id,
            email=email,
            email_verified=False,
            password_hash=make_password(password),
            full_name=full_name,
            display_name=display_name,
            phone=phone,
            role=role,
            organisation="FrostLink Relief Network (Demo)",
            scope_id=scope_id,
            account_status="ACTIVE",
            auth_provider="local-demo",
            notification_prefs=default_notifications_for_role(role),
        )
        token = f"fl_{secrets.token_urlsafe(32)}"
        AuthSession.objects.create(token=token, user=user)
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="USER",
            target_entity_id=user_id,
            action="USER_REGISTERED",
            actor_id=user_id,
            actor_name=display_name,
            actor_role=role,
            new_state=f"ACTIVE ({role})",
            correlation_id=correlation_id,
            reason=f"Account registered as {role}",
        )
        return token, user.to_safe_dict()


def login_user(payload: dict, correlation_id: str) -> tuple[str, dict]:
    email = str(payload.get("email") or "").strip().lower()
    password = str(payload.get("password") or "")
    if not email or not password:
        raise AppError(400, "INVALID_CREDENTIALS", "Email and password are required.")

    user = UserProfile.objects.filter(email=email).first()
    if not user or not check_password(password, user.password_hash):
        raise AppError(401, "INVALID_CREDENTIALS", "Invalid email or password.")
    if user.account_status != "ACTIVE":
        raise AppError(403, "ACCOUNT_DEACTIVATED", "This account has been deactivated by an administrator.")

    token = f"fl_{secrets.token_urlsafe(32)}"
    AuthSession.objects.create(token=token, user=user)
    AuditEvent.objects.create(
        event_id=f"evt-{uuid.uuid4().hex[:10]}",
        target_entity_type="USER",
        target_entity_id=user.user_id,
        action="USER_SIGNED_IN",
        actor_id=user.user_id,
        actor_name=user.display_name,
        actor_role=user.role,
        correlation_id=correlation_id,
        reason="Session started",
    )
    return token, user.to_safe_dict()


def logout_session(headers: dict[str, str]) -> None:
    auth_header = headers.get("authorization", "").strip()
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        if token:
            AuthSession.objects.filter(token=token).delete()


def get_profile_for_actor(actor: Actor) -> dict:
    # In AWS mode (DynamoDB configured), store Cognito profiles in shared DynamoDB table
    # so every warm/cold Lambda container enforces the exact same role & scope.
    if not actor.is_demo and settings.FROSTLINK_DYNAMODB_TABLE:
        from .dynamodb_adapter import get_user_store

        now_iso = datetime.now(timezone.utc).isoformat()
        store = get_user_store(settings.FROSTLINK_DYNAMODB_TABLE)
        existing = store.get_profile(actor.user_id)
        if existing:
            return _ddb_to_safe_dict(existing)
        email = actor.email or f"{actor.user_id[:16]}@cognito.frostlink.local"
        created = store.put_profile_if_absent(
            {
                "userId": actor.user_id,
                "email": email,
                "emailVerified": actor.email_verified,
                "fullName": actor.display_name,
                "displayName": actor.display_name,
                "phone": "",
                "role": actor.role if actor.role in ALL_ROLES else "VOLUNTEER",
                "organisation": "FrostLink Relief Network",
                "scopeId": actor.scope_id or "",
                "accountStatus": "ACTIVE",
                "authProvider": "cognito",
                "notificationPrefs": default_notifications_for_role(actor.role),
                "createdAt": now_iso,
                "updatedAt": now_iso,
            }
        )
        return _ddb_to_safe_dict(created)

    user = UserProfile.objects.filter(user_id=actor.user_id).first()
    if user:
        return user.to_safe_dict()

    # Auto-provision trusted profile record for authenticated Amazon Cognito users
    if not actor.is_demo:
        email = actor.email or f"{actor.user_id[:16]}@cognito.frostlink.local"
        user, _ = UserProfile.objects.get_or_create(
            user_id=actor.user_id,
            defaults={
                "email": email,
                "email_verified": actor.email_verified,
                "password_hash": "",
                "full_name": actor.display_name,
                "display_name": actor.display_name,
                "phone": "",
                "role": actor.role if actor.role in ALL_ROLES else "VOLUNTEER",
                "organisation": "FrostLink Relief Network",
                "scope_id": actor.scope_id or "",
                "account_status": "ACTIVE",
                "auth_provider": "cognito",
                "notification_prefs": default_notifications_for_role(actor.role),
            },
        )
        return user.to_safe_dict()

    # Fallback safe representation for synthetic concurrency test actors
    return {
        "userId": actor.user_id,
        "email": f"{actor.user_id}@demo.frostlink.local",
        "emailVerified": False,
        "fullName": actor.display_name,
        "displayName": actor.display_name,
        "phone": "",
        "role": actor.role,
        "organisation": "FrostLink Relief Network (Demo)",
        "scopeId": actor.scope_id or "",
        "accountStatus": "ACTIVE",
        "authProvider": "local-demo",
        "notificationPrefs": default_notifications_for_role(actor.role),
        "permissions": [],
        "createdAt": "",
        "updatedAt": "",
        "isDemo": True,
    }


def update_own_profile(actor: Actor, payload: dict, correlation_id: str) -> dict:
    # SECURITY: explicitly reject self-elevation attempts
    forbidden_keys = {"role", "userId", "scopeId", "organisation", "accountStatus"}
    attempted = forbidden_keys.intersection(payload.keys())
    if attempted:
        raise AppError(
            403,
            "FORBIDDEN_FIELD",
            f"You cannot modify admin-controlled field(s): {', '.join(sorted(attempted))}.",
        )

    if not actor.is_demo and settings.FROSTLINK_DYNAMODB_TABLE:
        from .dynamodb_adapter import get_user_store

        fields: dict = {}
        if "fullName" in payload:
            full_name = str(payload["fullName"] or "").strip()
            if not full_name or len(full_name) > 120:
                raise AppError(400, "INVALID_NAME", "Full name must be 1–120 characters.")
            fields["fullName"] = full_name
        if "displayName" in payload:
            display_name = str(payload["displayName"] or "").strip()
            if not display_name or len(display_name) > 80:
                raise AppError(400, "INVALID_NAME", "Display name must be 1–80 characters.")
            fields["displayName"] = display_name
        if "phone" in payload:
            phone = str(payload["phone"] or "").strip()
            if phone and not PHONE_RE.match(phone):
                raise AppError(400, "INVALID_PHONE", "Phone number format is invalid.")
            fields["phone"] = phone
        get_profile_for_actor(actor)
        now_iso = datetime.now(timezone.utc).isoformat()
        updated = get_user_store(settings.FROSTLINK_DYNAMODB_TABLE).update_fields(
            user_id=actor.user_id,
            fields=fields,
            now_iso=now_iso,
        )
        return _ddb_to_safe_dict(updated)

    user = UserProfile.objects.filter(user_id=actor.user_id).first()
    if not user:
        raise AppError(404, "USER_NOT_FOUND", "User profile record not found.")

    if "fullName" in payload:
        full_name = str(payload["fullName"] or "").strip()
        if not full_name or len(full_name) > 120:
            raise AppError(400, "INVALID_NAME", "Full name must be 1–120 characters.")
        user.full_name = full_name
    if "displayName" in payload:
        display_name = str(payload["displayName"] or "").strip()
        if not display_name or len(display_name) > 80:
            raise AppError(400, "INVALID_NAME", "Display name must be 1–80 characters.")
        user.display_name = display_name
    if "phone" in payload:
        phone = str(payload["phone"] or "").strip()
        if phone and not PHONE_RE.match(phone):
            raise AppError(400, "INVALID_PHONE", "Phone number format is invalid.")
        user.phone = phone

    user.save()
    AuditEvent.objects.create(
        event_id=f"evt-{uuid.uuid4().hex[:10]}",
        target_entity_type="USER",
        target_entity_id=user.user_id,
        action="PROFILE_UPDATED",
        actor_id=user.user_id,
        actor_name=user.display_name,
        actor_role=user.role,
        correlation_id=correlation_id,
        reason="Updated permitted personal profile details",
    )
    return user.to_safe_dict()


def complete_onboarding(actor: Actor, payload: dict, correlation_id: str) -> dict:
    """One-time initial role selection for newly registered Cognito users (never allows ADMIN)."""
    role = str(payload.get("role") or "VOLUNTEER").upper()
    if role not in SELF_REGISTER_ROLES:
        raise AppError(
            403,
            "FORBIDDEN_ROLE",
            "Self-registration is limited to Volunteer, Collection Coordinator, or Shelter Coordinator.",
        )

    scope_id = str(payload.get("scopeId") or "").strip()[:64]
    if role == "VOLUNTEER":
        scope_id = ""

    # Ensure profile exists first
    get_profile_for_actor(actor)

    if not actor.is_demo and settings.FROSTLINK_DYNAMODB_TABLE:
        from .dynamodb_adapter import get_user_store

        now_iso = datetime.now(timezone.utc).isoformat()
        store = get_user_store(settings.FROSTLINK_DYNAMODB_TABLE)
        try:
            updated = store.complete_onboarding(
                user_id=actor.user_id,
                role=role,
                scope_id=scope_id,
                notification_prefs=default_notifications_for_role(role),
                now_iso=now_iso,
            )
        except RuntimeError as exc:
            if str(exc) == "ALREADY_ONBOARDED":
                raise AppError(
                    403,
                    "ALREADY_ONBOARDED",
                    "Initial role selection has already been completed. Contact an administrator to change roles.",
                ) from exc
            raise
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="USER",
            target_entity_id=actor.user_id,
            action="USER_ROLE_ONBOARDED",
            actor_id=actor.user_id,
            actor_name=str(updated.get("displayName") or actor.display_name),
            actor_role=role,
            new_state=f"{role}/{scope_id}",
            correlation_id=correlation_id,
            reason=f"Initial role selected during signup: {role}",
        )
        return _ddb_to_safe_dict(updated)

    user = UserProfile.objects.filter(user_id=actor.user_id).first()
    if not user:
        raise AppError(404, "USER_NOT_FOUND", "User profile record not found.")

    already_onboarded = AuditEvent.objects.filter(
        target_entity_type="USER",
        target_entity_id=user.user_id,
        action="USER_ROLE_ONBOARDED",
    ).exists()
    if already_onboarded:
        raise AppError(
            403,
            "ALREADY_ONBOARDED",
            "Initial role selection has already been completed. Contact an administrator to change roles.",
        )

    prev_state = f"{user.role}/{user.scope_id}"
    user.role = role
    user.scope_id = scope_id
    user.notification_prefs = default_notifications_for_role(role)
    user.save()

    AuditEvent.objects.create(
        event_id=f"evt-{uuid.uuid4().hex[:10]}",
        target_entity_type="USER",
        target_entity_id=user.user_id,
        action="USER_ROLE_ONBOARDED",
        actor_id=user.user_id,
        actor_name=user.display_name,
        actor_role=role,
        previous_state=prev_state,
        new_state=f"{user.role}/{user.scope_id}",
        correlation_id=correlation_id,
        reason=f"Initial role selected during signup: {role}",
    )
    return user.to_safe_dict()


def update_own_notifications(actor: Actor, payload: dict, correlation_id: str) -> dict:
    if not actor.is_demo and settings.FROSTLINK_DYNAMODB_TABLE:
        from .dynamodb_adapter import get_user_store

        profile = get_profile_for_actor(actor)
        allowed = set(default_notifications_for_role(profile["role"]).keys())
        prefs = dict(profile["notificationPrefs"] or default_notifications_for_role(profile["role"]))
        for k, v in payload.items():
            if k in allowed and isinstance(v, bool):
                prefs[k] = v
        now_iso = datetime.now(timezone.utc).isoformat()
        updated = get_user_store(settings.FROSTLINK_DYNAMODB_TABLE).update_fields(
            user_id=actor.user_id,
            fields={"notificationPrefs": prefs},
            now_iso=now_iso,
        )
        return _ddb_to_safe_dict(updated)

    user = UserProfile.objects.filter(user_id=actor.user_id).first()
    if not user:
        raise AppError(404, "USER_NOT_FOUND", "User profile record not found.")

    allowed = set(default_notifications_for_role(user.role).keys())
    prefs = dict(user.notification_prefs or default_notifications_for_role(user.role))
    for k, v in payload.items():
        if k in allowed and isinstance(v, bool):
            prefs[k] = v
    user.notification_prefs = prefs
    user.save()

    AuditEvent.objects.create(
        event_id=f"evt-{uuid.uuid4().hex[:10]}",
        target_entity_type="USER",
        target_entity_id=user.user_id,
        action="NOTIFICATION_PREFS_UPDATED",
        actor_id=user.user_id,
        actor_name=user.display_name,
        actor_role=user.role,
        correlation_id=correlation_id,
        reason="Updated role notification preferences",
    )
    return user.to_safe_dict()


def admin_list_users(actor: Actor, search: str = "", role_filter: str = "") -> list[dict]:
    require_role(actor, ("ADMIN",), "view registered users")
    q = search.strip().lower()
    rf = (role_filter or "ALL").upper()

    if not actor.is_demo and settings.FROSTLINK_DYNAMODB_TABLE:
        from .dynamodb_adapter import get_user_store

        items = get_user_store(settings.FROSTLINK_DYNAMODB_TABLE).list_profiles()
        results = []
        for raw in items:
            u = _ddb_to_safe_dict(raw)
            if rf != "ALL" and u["role"] != rf:
                continue
            if (
                q
                and q not in u["fullName"].lower()
                and q not in u["email"].lower()
                and q not in u["userId"].lower()
            ):
                continue
            results.append(u)
        results.sort(key=lambda x: (x["role"], x["fullName"].lower()))
        return results

    qs = UserProfile.objects.all().order_by("role", "full_name")
    if rf != "ALL":
        qs = qs.filter(role=rf)
    results = []
    for u in qs:
        if q and q not in u.full_name.lower() and q not in u.email.lower() and q not in u.user_id.lower():
            continue
        results.append(u.to_safe_dict())
    return results


def admin_grant_role_by_email(actor: Actor, payload: dict, correlation_id: str) -> dict:
    """Admin-only: pre-authorize or immediately promote an email address to any role (including ADMIN)."""
    require_role(actor, ("ADMIN",), "assign roles by email")
    email = str(payload.get("email") or "").strip().lower()
    if not email or "@" not in email or len(email) > 180:
        raise AppError(400, "INVALID_EMAIL", "A valid email address is required.")
    new_role = str(payload.get("role") or "").strip().upper()
    if new_role not in ALL_ROLES:
        raise AppError(400, "INVALID_ROLE", f"Invalid role: {new_role}")
    scope_id = str(payload.get("scopeId") or "").strip()[:64]
    if new_role in ("VOLUNTEER", "ADMIN"):
        scope_id = ""
    if actor.email and email == actor.email.lower() and new_role != actor.role:
        raise AppError(403, "CANNOT_CHANGE_OWN_ROLE", "Administrators cannot change their own role.")

    now_iso = datetime.now(timezone.utc).isoformat()
    if not actor.is_demo and settings.FROSTLINK_DYNAMODB_TABLE:
        from .dynamodb_adapter import get_user_store

        store = get_user_store(settings.FROSTLINK_DYNAMODB_TABLE)
        store.put_email_grant(
            email=email,
            role=new_role,
            scope_id=scope_id,
            granted_by=actor.email or actor.user_id,
            now_iso=now_iso,
        )
        # If the user already exists in INDEX#USERS, promote them immediately too
        matched_user = None
        for item in store.list_profiles():
            if str(item.get("email") or "").strip().lower() == email:
                updated = store.update_fields(
                    user_id=str(item["userId"]),
                    fields={
                        "role": new_role,
                        "scopeId": scope_id,
                        "notificationPrefs": default_notifications_for_role(new_role),
                    },
                    now_iso=now_iso,
                )
                matched_user = _ddb_to_safe_dict(updated)
                break
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="USER",
            target_entity_id=matched_user["userId"] if matched_user else email,
            action="ADMIN_ROLE_GRANTED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            new_state=f"{new_role}/{scope_id}",
            correlation_id=correlation_id,
            reason=f"Role {new_role} granted to {email}",
        )
        return {
            "email": email,
            "role": new_role,
            "scopeId": scope_id,
            "appliedImmediately": bool(matched_user),
            "user": matched_user,
        }

    existing = UserProfile.objects.filter(email=email).first()
    if existing:
        existing.role = new_role
        existing.scope_id = scope_id
        existing.notification_prefs = default_notifications_for_role(new_role)
        existing.save()
        return {
            "email": email,
            "role": new_role,
            "scopeId": scope_id,
            "appliedImmediately": True,
            "user": existing.to_safe_dict(),
        }
    return {
        "email": email,
        "role": new_role,
        "scopeId": scope_id,
        "appliedImmediately": False,
        "user": None,
    }


def admin_update_user(actor: Actor, target_user_id: str, payload: dict, correlation_id: str) -> dict:
    require_role(actor, ("ADMIN",), "manage user roles and scopes")
    if not actor.is_demo and settings.FROSTLINK_DYNAMODB_TABLE:
        from .dynamodb_adapter import get_user_store

        store = get_user_store(settings.FROSTLINK_DYNAMODB_TABLE)
        raw = store.get_profile(target_user_id)
        if not raw:
            raise AppError(404, "USER_NOT_FOUND", f"User {target_user_id} not found.")
        current_role = str(raw.get("role", "VOLUNTEER")).upper()
        if target_user_id == actor.user_id and "role" in payload and str(payload["role"]).upper() != current_role:
            raise AppError(403, "CANNOT_CHANGE_OWN_ROLE", "Administrators cannot change their own role.")
        fields: dict = {}
        if "role" in payload:
            new_role = str(payload["role"]).upper()
            if new_role not in ALL_ROLES:
                raise AppError(400, "INVALID_ROLE", f"Invalid role: {new_role}")
            fields["role"] = new_role
            fields["notificationPrefs"] = default_notifications_for_role(new_role)
            if raw.get("email"):
                store.put_email_grant(
                    email=str(raw["email"]),
                    role=new_role,
                    scope_id=str(payload.get("scopeId", raw.get("scopeId", ""))),
                    granted_by=actor.email or actor.user_id,
                    now_iso=datetime.now(timezone.utc).isoformat(),
                )
        if "scopeId" in payload:
            fields["scopeId"] = str(payload["scopeId"] or "").strip()[:64]
        if "organisation" in payload:
            org = str(payload["organisation"] or "").strip()[:120]
            if org:
                fields["organisation"] = org
        if "accountStatus" in payload:
            status = str(payload["accountStatus"]).upper()
            if status not in VALID_STATUSES:
                raise AppError(400, "INVALID_STATUS", f"Invalid status: {status}")
            if target_user_id == actor.user_id and status == "DEACTIVATED":
                raise AppError(403, "CANNOT_DEACTIVATE_SELF", "You cannot deactivate your own active account.")
            fields["accountStatus"] = status
        updated = store.update_fields(
            user_id=target_user_id,
            fields=fields,
            now_iso=datetime.now(timezone.utc).isoformat(),
        )
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="USER",
            target_entity_id=target_user_id,
            action="ADMIN_USER_UPDATED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            new_state=f"{updated.get('role')}/{updated.get('accountStatus')}/{updated.get('scopeId')}",
            correlation_id=correlation_id,
            reason=f"Updated by admin {actor.display_name}",
        )
        return _ddb_to_safe_dict(updated)
    user = UserProfile.objects.filter(user_id=target_user_id).first()
    if not user:
        raise AppError(404, "USER_NOT_FOUND", f"User {target_user_id} not found.")

    # Rule from PRD: No user (including admin) may change their own role to prevent accidental lockout/self-elevation.
    if target_user_id == actor.user_id and "role" in payload and payload["role"] != user.role:
        raise AppError(403, "CANNOT_CHANGE_OWN_ROLE", "Administrators cannot change their own role.")

    prev_state = f"{user.role}/{user.account_status}/{user.scope_id}"
    if "role" in payload:
        new_role = str(payload["role"]).upper()
        if new_role not in ALL_ROLES:
            raise AppError(400, "INVALID_ROLE", f"Invalid role: {new_role}")
        user.role = new_role
        user.notification_prefs = default_notifications_for_role(new_role)
    if "scopeId" in payload:
        user.scope_id = str(payload["scopeId"] or "").strip()[:64]
    if "organisation" in payload:
        org = str(payload["organisation"] or "").strip()[:120]
        if org:
            user.organisation = org
    if "accountStatus" in payload:
        status = str(payload["accountStatus"]).upper()
        if status not in VALID_STATUSES:
            raise AppError(400, "INVALID_STATUS", f"Invalid status: {status}")
        if target_user_id == actor.user_id and status == "DEACTIVATED":
            raise AppError(403, "CANNOT_DEACTIVATE_SELF", "You cannot deactivate your own active account.")
        user.account_status = status
        if status == "DEACTIVATED":
            AuthSession.objects.filter(user=user).delete()

    user.save()
    AuditEvent.objects.create(
        event_id=f"evt-{uuid.uuid4().hex[:10]}",
        target_entity_type="USER",
        target_entity_id=user.user_id,
        action="ADMIN_USER_UPDATED",
        actor_id=actor.user_id,
        actor_name=actor.display_name,
        actor_role=actor.role,
        previous_state=prev_state,
        new_state=f"{user.role}/{user.account_status}/{user.scope_id}",
        correlation_id=correlation_id,
        reason=f"Updated by admin {actor.display_name}",
    )
    return user.to_safe_dict()
