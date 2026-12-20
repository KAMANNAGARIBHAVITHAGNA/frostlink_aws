import json
import uuid
from datetime import datetime, timezone

from django.conf import settings
from django.http import HttpRequest, JsonResponse

from . import account_services, services
from .auth import DEMO_ACTORS, AppError, require_role, resolve_actor
from .cache import cache_get, cache_set, invalidate_all
from .dynamodb_ops import get_ops_store
from .models import AuditEvent, CollectionPoint, InventoryItem, Reservation, Shelter, ShelterRequest
from .rate_limit import check_rate_limit
from .seed import seed_demo_data


def _correlation_id(request: HttpRequest) -> str:
    return request.headers.get("x-correlation-id") or f"req_{uuid.uuid4().hex[:12]}"


def _json_body(request: HttpRequest) -> dict:
    if not request.body:
        return {}
    try:
        parsed = json.loads(request.body.decode("utf-8"))
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}


def _respond(
    payload: dict,
    status: int,
    corr_id: str,
    replayed: bool | None = None,
    cache_control: str = "no-store",
) -> JsonResponse:
    res = JsonResponse(payload, status=status)
    res["x-correlation-id"] = corr_id
    res["Cache-Control"] = cache_control
    if replayed is not None:
        res["x-idempotency-replayed"] = "true" if replayed else "false"
    return res


def _handle_error(exc: Exception, corr_id: str) -> JsonResponse:
    if isinstance(exc, AppError):
        payload = {
            "error": exc.code,
            "message": exc.message,
            "correlationId": corr_id,
            "refreshRequired": exc.refresh_required,
        }
        if exc.retry_after is not None:
            payload["retryAfter"] = exc.retry_after
        res = _respond(payload, exc.status_code, corr_id)
        if exc.retry_after is not None:
            res["Retry-After"] = str(exc.retry_after)
        return res
    return _respond(
        {
            "error": "INTERNAL_ERROR",
            "message": "An unexpected error occurred while processing the request.",
            "correlationId": corr_id,
        },
        500,
        corr_id,
    )


def _headers_lower(request: HttpRequest) -> dict[str, str]:
    return {k.lower(): v for k, v in request.headers.items()}


def _storage_mode() -> str:
    return "aws-dynamodb" if settings.FROSTLINK_DYNAMODB_TABLE else "django-sqlite-transactional"


def _ddb_store():
    return get_ops_store(settings.FROSTLINK_DYNAMODB_TABLE) if settings.FROSTLINK_DYNAMODB_TABLE else None


def health(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    return _respond(
        {
            "status": "ok",
            "backend": "django",
            "storageMode": _storage_mode(),
            "authMode": settings.FROSTLINK_AUTH_MODE,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "correlationId": corr_id,
        },
        200,
        corr_id,
    )


def demo_actors(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    if settings.FROSTLINK_AUTH_MODE == "cognito":
        return _handle_error(AppError(404, "NOT_FOUND", "Disabled in Cognito mode."), corr_id)
    actors = [actor.to_dict(key=key) for key, actor in DEMO_ACTORS.items()]
    return _respond({"actors": actors, "correlationId": corr_id}, 200, corr_id)


def _client_rate_key(request: HttpRequest, email: str = "") -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    ip = forwarded.split(",")[0].strip() if forwarded else request.META.get("REMOTE_ADDR", "unknown")
    clean_email = email.strip().lower()[:120]
    return f"ip:{ip}:{clean_email}" if clean_email else f"ip:{ip}"


def auth_signup(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        if request.method != "POST":
            raise AppError(405, "METHOD_NOT_ALLOWED", "POST required.")
        body = _json_body(request)
        check_rate_limit(_client_rate_key(request, str(body.get("email") or "")), "auth")
        token, user = account_services.signup_user(body, corr_id)
        return _respond({"token": token, "user": user, "correlationId": corr_id}, 201, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def auth_login(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        if request.method != "POST":
            raise AppError(405, "METHOD_NOT_ALLOWED", "POST required.")
        body = _json_body(request)
        check_rate_limit(_client_rate_key(request, str(body.get("email") or "")), "auth")
        token, user = account_services.login_user(body, corr_id)
        return _respond({"token": token, "user": user, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def auth_logout(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        account_services.logout_session(_headers_lower(request))
        return _respond({"ok": True, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def me(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        profile = account_services.get_profile_for_actor(actor)
        return _respond({"user": profile, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def me_onboarding(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "profile_update")
        if request.method != "POST":
            raise AppError(405, "METHOD_NOT_ALLOWED", "POST required.")
        updated = account_services.complete_onboarding(actor, _json_body(request), corr_id)
        return _respond({"user": updated, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def me_profile(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "profile_update")
        if request.method != "PATCH":
            raise AppError(405, "METHOD_NOT_ALLOWED", "PATCH required.")
        updated = account_services.update_own_profile(actor, _json_body(request), corr_id)
        return _respond({"user": updated, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def me_notifications(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "profile_update")
        if request.method != "PATCH":
            raise AppError(405, "METHOD_NOT_ALLOWED", "PATCH required.")
        updated = account_services.update_own_notifications(actor, _json_body(request), corr_id)
        return _respond({"user": updated, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def admin_users(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "admin")
        users = account_services.admin_list_users(
            actor,
            search=request.GET.get("search", ""),
            role_filter=request.GET.get("role", "ALL"),
        )
        return _respond({"users": users, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def admin_grant_role(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "admin")
        if request.method != "POST":
            raise AppError(405, "METHOD_NOT_ALLOWED", "POST required.")
        result = account_services.admin_grant_role_by_email(actor, _json_body(request), corr_id)
        return _respond({**result, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def admin_user_detail(request: HttpRequest, user_id: str) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "admin")
        if request.method != "PATCH":
            raise AppError(405, "METHOD_NOT_ALLOWED", "PATCH required.")
        updated = account_services.admin_update_user(actor, user_id, _json_body(request), corr_id)
        return _respond({"user": updated, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def overview(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "read")
        cached = cache_get("overview")
        if cached is not None:
            return _respond(
                {"summary": cached, "correlationId": corr_id, "cached": True},
                200,
                corr_id,
                cache_control="private, max-age=5",
            )
        summary = services.get_overview_summary(_storage_mode())
        cache_set("overview", summary)
        return _respond(
            {"summary": summary, "correlationId": corr_id, "cached": False},
            200,
            corr_id,
            cache_control="private, max-age=5",
        )
    except Exception as exc:
        return _handle_error(exc, corr_id)


def points(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        if request.method == "GET":
            check_rate_limit(actor.user_id, "read")
            cached = cache_get("points")
            if cached is not None:
                return _respond(
                    {"points": cached, "correlationId": corr_id},
                    200,
                    corr_id,
                    cache_control="private, max-age=5",
                )
            ddb = _ddb_store()
            if ddb:
                items = ddb.list_points()
            else:
                items = [p.to_dict() for p in CollectionPoint.objects.all().order_by("name")]
            cache_set("points", items)
            return _respond(
                {"points": items, "correlationId": corr_id},
                200,
                corr_id,
                cache_control="private, max-age=5",
            )
        if request.method == "POST":
            check_rate_limit(actor.user_id, "admin")
            pt = services.create_collection_point(actor, _json_body(request), corr_id)
            invalidate_all()
            return _respond({"point": pt, "correlationId": corr_id}, 201, corr_id)
        return _handle_error(AppError(405, "METHOD_NOT_ALLOWED", "Method not allowed."), corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def inventory_list(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "read")
        cached = cache_get("inventory")
        if cached is not None:
            return _respond(
                {"inventory": cached, "correlationId": corr_id},
                200,
                corr_id,
                cache_control="private, max-age=5",
            )
        ddb = _ddb_store()
        if ddb:
            items = ddb.list_inventory()
        else:
            qs = InventoryItem.objects.select_related("point").order_by("point__name", "item_type")
            items = [i.to_dict() for i in qs]
        cache_set("inventory", items)
        return _respond(
            {"inventory": items, "correlationId": corr_id},
            200,
            corr_id,
            cache_control="private, max-age=5",
        )
    except Exception as exc:
        return _handle_error(exc, corr_id)


def point_inventory(request: HttpRequest, point_id: str) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "read")
        ddb = _ddb_store()
        if ddb:
            if not ddb.get_point(point_id):
                raise AppError(404, "POINT_NOT_FOUND", f"Collection point {point_id} not found.")
            return _respond(
                {"inventory": ddb.list_inventory(point_id=point_id), "correlationId": corr_id},
                200,
                corr_id,
            )
        if not CollectionPoint.objects.filter(point_id=point_id).exists():
            raise AppError(404, "POINT_NOT_FOUND", f"Collection point {point_id} not found.")
        qs = InventoryItem.objects.select_related("point").filter(point_id=point_id)
        return _respond(
            {"inventory": [i.to_dict() for i in qs], "correlationId": corr_id}, 200, corr_id
        )
    except Exception as exc:
        return _handle_error(exc, corr_id)


def stock_movements(request: HttpRequest, point_id: str) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        if request.method != "POST":
            raise AppError(405, "METHOD_NOT_ALLOWED", "POST required.")
        inv = services.record_stock_movement(actor, point_id, _json_body(request), corr_id)
        invalidate_all()
        return _respond({"inventory": inv, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def shelters(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "read")
        cached = cache_get("shelters")
        if cached is not None:
            return _respond(
                {"shelters": cached, "correlationId": corr_id},
                200,
                corr_id,
                cache_control="private, max-age=5",
            )
        ddb = _ddb_store()
        if ddb:
            items = ddb.list_shelters()
        else:
            items = [s.to_dict() for s in Shelter.objects.all().order_by("name")]
        cache_set("shelters", items)
        return _respond(
            {"shelters": items, "correlationId": corr_id},
            200,
            corr_id,
            cache_control="private, max-age=5",
        )
    except Exception as exc:
        return _handle_error(exc, corr_id)


def shelter_requests(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        if request.method == "GET":
            check_rate_limit(actor.user_id, "read")
            status_filter = request.GET.get("status", "").upper()
            cache_key = f"requests:{status_filter or 'ALL'}"
            cached = cache_get(cache_key)
            if cached is not None:
                return _respond(
                    {"requests": cached, "correlationId": corr_id},
                    200,
                    corr_id,
                    cache_control="private, max-age=5",
                )
            ddb = _ddb_store()
            if ddb:
                payload_items = ddb.list_requests(status_filter)
            else:
                qs = ShelterRequest.objects.select_related("shelter").all()
                if status_filter and status_filter != "ALL":
                    qs = qs.filter(status=status_filter)
                rank = {"CRITICAL": 0, "HIGH": 1, "NORMAL": 2}
                items = sorted(qs, key=lambda r: (rank.get(r.priority, 3), r.due_date))
                payload_items = [r.to_dict() for r in items]
            cache_set(cache_key, payload_items)
            return _respond(
                {"requests": payload_items, "correlationId": corr_id},
                200,
                corr_id,
                cache_control="private, max-age=5",
            )
        if request.method == "POST":
            check_rate_limit(actor.user_id, "admin")
            req_data = services.create_shelter_request(actor, _json_body(request), corr_id)
            invalidate_all()
            return _respond({"request": req_data, "correlationId": corr_id}, 201, corr_id)
        raise AppError(405, "METHOD_NOT_ALLOWED", "Method not allowed.")
    except Exception as exc:
        return _handle_error(exc, corr_id)


def shelter_request_detail(request: HttpRequest, request_id: str) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        if request.method != "PATCH":
            raise AppError(405, "METHOD_NOT_ALLOWED", "PATCH required.")
        updated = services.update_shelter_request(actor, request_id, _json_body(request), corr_id)
        invalidate_all()
        return _respond({"request": updated, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def reservations(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        if request.method != "POST":
            raise AppError(405, "METHOD_NOT_ALLOWED", "POST required.")
        check_rate_limit(actor.user_id, "reservation_create")
        idemp_key = request.headers.get("idempotency-key", "")
        res_data, replayed = services.reserve_stock(actor, _json_body(request), idemp_key, corr_id)
        if not replayed:
            invalidate_all()
        return _respond(
            {"reservation": res_data, "replayed": replayed, "correlationId": corr_id},
            200 if replayed else 201,
            corr_id,
            replayed=replayed,
        )
    except Exception as exc:
        return _handle_error(exc, corr_id)


def my_reservations(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "read")
        ddb = _ddb_store()
        if ddb:
            items = ddb.list_reservations()
            if actor.role == "VOLUNTEER":
                items = [r for r in items if r["volunteerId"] == actor.user_id]
            elif actor.role == "SHELTER_COORDINATOR" and actor.scope_id:
                items = [r for r in items if r["shelterId"] == actor.scope_id]
            elif actor.role == "COLLECTION_COORDINATOR" and actor.scope_id:
                items = [r for r in items if r["pointId"] == actor.scope_id]
            return _respond({"reservations": items, "correlationId": corr_id}, 200, corr_id)
        qs = Reservation.objects.select_related("point", "shelter").order_by("-created_at")
        if actor.role == "VOLUNTEER":
            qs = qs.filter(volunteer_id=actor.user_id)
        elif actor.role == "SHELTER_COORDINATOR" and actor.scope_id:
            qs = qs.filter(shelter_id=actor.scope_id)
        elif actor.role == "COLLECTION_COORDINATOR" and actor.scope_id:
            qs = qs.filter(point_id=actor.scope_id)
        return _respond(
            {"reservations": [r.to_dict() for r in qs], "correlationId": corr_id}, 200, corr_id
        )
    except Exception as exc:
        return _handle_error(exc, corr_id)


def reservation_detail(request: HttpRequest, reservation_id: str) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "read")
        detail = services.get_reservation_detail(actor, reservation_id)
        return _respond({**detail, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def reservation_pickup(request: HttpRequest, reservation_id: str) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        res_data = services.mark_picked_up(actor, reservation_id, _json_body(request), corr_id)
        invalidate_all()
        return _respond({"reservation": res_data, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def reservation_delivery(request: HttpRequest, reservation_id: str) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        res_data = services.mark_delivered(actor, reservation_id, _json_body(request), corr_id)
        invalidate_all()
        return _respond({"reservation": res_data, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def reservation_issue(request: HttpRequest, reservation_id: str) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        res_data = services.report_issue(actor, reservation_id, _json_body(request), corr_id)
        invalidate_all()
        return _respond({"reservation": res_data, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def reservation_cancel(request: HttpRequest, reservation_id: str) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "reservation_cancel")
        res_data = services.cancel_reservation(actor, reservation_id, _json_body(request), corr_id)
        invalidate_all()
        return _respond({"reservation": res_data, "correlationId": corr_id}, 200, corr_id)
    except Exception as exc:
        return _handle_error(exc, corr_id)


def audit_events(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "read")
        entity_id = request.GET.get("entityId")
        ddb = _ddb_store()
        if ddb:
            actor_filter = actor.user_id if actor.role == "VOLUNTEER" else None
            events = ddb.list_audit(entity_id=entity_id, actor_id=actor_filter)
            return _respond({"events": events, "correlationId": corr_id}, 200, corr_id)
        qs = AuditEvent.objects.all().order_by("-timestamp")
        if entity_id:
            qs = qs.filter(target_entity_id=entity_id)
        if actor.role == "VOLUNTEER":
            qs = qs.filter(actor_id=actor.user_id)
        return _respond(
            {"events": [e.to_dict() for e in qs], "correlationId": corr_id}, 200, corr_id
        )
    except Exception as exc:
        return _handle_error(exc, corr_id)


def demo_reset(request: HttpRequest) -> JsonResponse:
    corr_id = _correlation_id(request)
    try:
        actor = resolve_actor(_headers_lower(request))
        check_rate_limit(actor.user_id, "admin")
        require_role(actor, ("ADMIN",), "reset demo data")
        if settings.FROSTLINK_DISABLE_DEMO_RESET:
            raise AppError(403, "FORBIDDEN", "Demo reset is disabled in this environment.")
        preset = "concurrency" if _json_body(request).get("preset") == "concurrency" else "standard"
        seed_demo_data(preset)
        invalidate_all()
        return _respond(
            {
                "ok": True,
                "preset": preset,
                "resetAt": datetime.now(timezone.utc).isoformat(),
                "correlationId": corr_id,
            },
            200,
            corr_id,
        )
    except Exception as exc:
        return _handle_error(exc, corr_id)
