import hashlib
import json
import secrets
import threading
import uuid
from datetime import datetime, timezone

from botocore.exceptions import ClientError
from django.conf import settings
from django.db import transaction
from django.db.models import F

from .auth import Actor, AppError, require_role
from .dynamodb_ops import get_ops_store
from .models import (
    AuditEvent,
    CollectionPoint,
    IdempotencyRecord,
    InventoryItem,
    Reservation,
    Shelter,
    ShelterRequest,
)

VALID_ITEM_TYPES = {"BLANKET", "JACKET", "THERMAL_KIT", "SOCKS_PACK"}
VALID_PRIORITIES = {"NORMAL", "HIGH", "CRITICAL"}
VALID_REQUEST_STATUSES = {"OPEN", "FULFILLED", "CLOSED"}
VALID_MOVEMENTS = {"DONATION_ADDED", "ADJUSTMENT", "QUARANTINE"}

ALLOWED_TRANSITIONS = {
    "RESERVED": {"PICKED_UP", "CANCELLED"},
    "PICKED_UP": {"DELIVERED", "ISSUE_REPORTED"},
    "ISSUE_REPORTED": {"DELIVERED", "CANCELLED"},
    "DELIVERED": set(),
    "CANCELLED": set(),
}

# Process-local mutex serializes SQLite write transactions cleanly under 50+ threads.
# Conditional UPDATE ... WHERE guards remain the authoritative invariant check.
_TX_LOCK = threading.RLock()


def _require_pos_int(val, field: str) -> int:
    if isinstance(val, bool) or not isinstance(val, int) or val <= 0:
        raise AppError(400, "INVALID_QUANTITY", f"{field} must be a positive integer.")
    return val


def _require_nonneg_int(val, field: str) -> int:
    if isinstance(val, bool) or not isinstance(val, int) or val < 0:
        raise AppError(400, "INVALID_VERSION", f"{field} must be a non-negative integer.")
    return val


def _require_str(val, field: str, max_len: int = 200) -> str:
    if not isinstance(val, str):
        raise AppError(400, "INVALID_INPUT", f"{field} is required.")
    s = val.strip()
    if not s or len(s) > max_len:
        raise AppError(400, "INVALID_INPUT", f"{field} must be 1-{max_len} characters.")
    return s


def _request_hash(payload: dict) -> str:
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _ref_code() -> str:
    return f"FR-{100000 + secrets.randbelow(900000)}"


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _ddb_store():
    table = getattr(settings, "FROSTLINK_DYNAMODB_TABLE", "")
    return get_ops_store(table) if table else None


def get_overview_summary(storage_mode: str) -> dict:
    ddb = _ddb_store()
    if ddb:
        inventory = ddb.list_inventory()
        open_reqs = ddb.list_requests("OPEN")
        reservations = ddb.list_reservations()
        return {
            "totalAvailable": sum(i["available"] for i in inventory),
            "totalReserved": sum(i["reserved"] for i in inventory),
            "totalDamaged": sum(i["damaged"] for i in inventory),
            "openRequestCount": len(open_reqs),
            "totalUnallocatedDemand": sum(r["remainingUnallocated"] for r in open_reqs),
            "activePickups": sum(
                1 for r in reservations if r["status"] in {"RESERVED", "PICKED_UP", "ISSUE_REPORTED"}
            ),
            "deliveredCount": sum(1 for r in reservations if r["status"] == "DELIVERED"),
            "storageMode": storage_mode,
            "isDemoData": True,
        }
    inventory = list(InventoryItem.objects.all())
    open_reqs = list(ShelterRequest.objects.filter(status="OPEN"))
    reservations = list(Reservation.objects.all())
    return {
        "totalAvailable": sum(i.available for i in inventory),
        "totalReserved": sum(i.reserved for i in inventory),
        "totalDamaged": sum(i.damaged for i in inventory),
        "openRequestCount": len(open_reqs),
        "totalUnallocatedDemand": sum(r.remaining_unallocated for r in open_reqs),
        "activePickups": sum(
            1 for r in reservations if r.status in {"RESERVED", "PICKED_UP", "ISSUE_REPORTED"}
        ),
        "deliveredCount": sum(1 for r in reservations if r.status == "DELIVERED"),
        "storageMode": storage_mode,
        "isDemoData": True,
    }


def create_collection_point(actor: Actor, payload: dict, correlation_id: str) -> dict:
    require_role(actor, ("COLLECTION_COORDINATOR", "ADMIN"), "create collection points")
    name = _require_str(payload.get("name"), "name", 120)
    address = _require_str(payload.get("address"), "address", 200)
    contact_label = str(payload.get("contactLabel") or "Coordinator Desk").strip()[:80]
    point_id = f"pt-{uuid.uuid4().hex[:8]}"

    ddb = _ddb_store()
    if ddb:
        return ddb.create_point(
            point_id=point_id,
            name=name,
            address=address,
            contact_label=contact_label,
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            correlation_id=correlation_id,
        )

    with _TX_LOCK, transaction.atomic():
        pt = CollectionPoint.objects.create(
            point_id=point_id,
            name=name,
            address=address,
            contact_label=contact_label,
            status="ACTIVE",
        )
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="COLLECTION_POINT",
            target_entity_id=point_id,
            action="COLLECTION_POINT_CREATED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            new_state="ACTIVE",
            correlation_id=correlation_id,
            reason=f"Created {name}",
        )
        return pt.to_dict()


def record_stock_movement(
    actor: Actor,
    point_id: str,
    payload: dict,
    correlation_id: str,
) -> dict:
    require_role(actor, ("COLLECTION_COORDINATOR", "ADMIN"), "modify collection stock")
    item_type = str(payload.get("itemType") or "")
    if item_type not in VALID_ITEM_TYPES:
        raise AppError(400, "INVALID_ITEM_TYPE", f"Invalid itemType: {item_type}")
    movement = str(payload.get("movementType") or "")
    if movement not in VALID_MOVEMENTS:
        raise AppError(400, "INVALID_MOVEMENT_TYPE", f"Invalid movementType: {movement}")
    qty = _require_pos_int(payload.get("quantity"), "quantity")
    reason = str(payload.get("reason") or f"{movement} recorded").strip()[:240]
    cond_note = str(payload.get("conditionNote") or "").strip()[:200]

    ddb = _ddb_store()
    if ddb:
        pt = ddb.get_point(point_id)
        if not pt:
            raise AppError(404, "POINT_NOT_FOUND", f"Collection point {point_id} not found.")
        inv = ddb.get_inventory(point_id, item_type)
        now_iso = _now().isoformat()
        if inv is None:
            if movement != "DONATION_ADDED":
                raise AppError(400, "INVALID_MOVEMENT", "Cannot adjust stock that does not exist.")
            updated = ddb.put_inventory_new(
                point_id=point_id,
                point_name=pt["name"],
                item_type=item_type,
                qty=qty,
                condition_note=cond_note,
                now=now_iso,
            )
            prev_ver, new_ver, delta = 0, 1, qty
        else:
            prev_ver = inv["version"]
            if movement == "QUARANTINE":
                if inv["available"] < qty:
                    raise AppError(
                        409,
                        "INSUFFICIENT_AVAILABLE_STOCK",
                        f"Cannot quarantine {qty}; only {inv['available']} usable unreserved units available.",
                        refresh_required=True,
                    )
                t_d, a_d, d_d, req_av, delta = -qty, -qty, qty, qty, -qty
            elif movement == "ADJUSTMENT":
                direction = -1 if payload.get("direction") == "REMOVE" else 1
                delta = direction * qty
                if direction < 0 and inv["available"] < qty:
                    raise AppError(
                        409,
                        "INSUFFICIENT_AVAILABLE_STOCK",
                        f"Cannot remove {qty}; only {inv['available']} available.",
                        refresh_required=True,
                    )
                t_d, a_d, d_d = delta, delta, 0
                req_av = qty if direction < 0 else None
            else:
                t_d, a_d, d_d, req_av, delta = qty, qty, 0, None, qty
            try:
                updated = ddb.update_inventory_movement(
                    point_id=point_id,
                    item_type=item_type,
                    expected_version=prev_ver,
                    total_delta=t_d,
                    available_delta=a_d,
                    damaged_delta=d_d,
                    require_available=req_av,
                    now=now_iso,
                )
            except ClientError as exc:
                if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                    raise AppError(
                        409,
                        "STOCK_CONFLICT",
                        "Inventory changed concurrently. Refresh and retry.",
                        refresh_required=True,
                    ) from exc
                raise
            new_ver = updated["version"]
        ddb.put_audit(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="INVENTORY",
            target_entity_id=f"{point_id}#{item_type}",
            action=movement,
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_version=prev_ver,
            new_version=new_ver,
            quantity_delta=delta,
            correlation_id=correlation_id,
            reason=reason,
            timestamp=now_iso,
        )
        return updated

    with _TX_LOCK, transaction.atomic():
        try:
            pt = CollectionPoint.objects.get(point_id=point_id)
        except CollectionPoint.DoesNotExist:
            raise AppError(404, "POINT_NOT_FOUND", f"Collection point {point_id} not found.")

        inv = InventoryItem.objects.filter(point=pt, item_type=item_type).first()
        if inv is None:
            if movement != "DONATION_ADDED":
                raise AppError(400, "INVALID_MOVEMENT", "Cannot adjust stock that does not exist.")
            inv = InventoryItem.objects.create(
                point=pt,
                item_type=item_type,
                total_usable=qty,
                available=qty,
                reserved=0,
                damaged=0,
                condition_note=cond_note or "Checked & usable",
                version=1,
            )
            prev_ver, new_ver, delta = 0, 1, qty
        else:
            prev_ver = inv.version
            new_ver = prev_ver + 1
            if movement == "QUARANTINE":
                if inv.available < qty:
                    raise AppError(
                        409,
                        "INSUFFICIENT_AVAILABLE_STOCK",
                        f"Cannot quarantine {qty}; only {inv.available} usable unreserved units available.",
                        refresh_required=True,
                    )
                updated_rows = InventoryItem.objects.filter(
                    pk=inv.pk, version=prev_ver, available__gte=qty
                ).update(
                    total_usable=F("total_usable") - qty,
                    available=F("available") - qty,
                    damaged=F("damaged") + qty,
                    version=F("version") + 1,
                )
                delta = -qty
            elif movement == "ADJUSTMENT":
                direction = -1 if payload.get("direction") == "REMOVE" else 1
                delta = direction * qty
                if direction < 0:
                    if inv.available < qty:
                        raise AppError(
                            409,
                            "INSUFFICIENT_AVAILABLE_STOCK",
                            f"Cannot remove {qty}; only {inv.available} available.",
                            refresh_required=True,
                        )
                    updated_rows = InventoryItem.objects.filter(
                        pk=inv.pk, version=prev_ver, available__gte=qty
                    ).update(
                        total_usable=F("total_usable") - qty,
                        available=F("available") - qty,
                        version=F("version") + 1,
                    )
                else:
                    updated_rows = InventoryItem.objects.filter(pk=inv.pk, version=prev_ver).update(
                        total_usable=F("total_usable") + qty,
                        available=F("available") + qty,
                        version=F("version") + 1,
                    )
            else:
                updated_rows = InventoryItem.objects.filter(pk=inv.pk, version=prev_ver).update(
                    total_usable=F("total_usable") + qty,
                    available=F("available") + qty,
                    version=F("version") + 1,
                )
                delta = qty

            if updated_rows != 1:
                raise AppError(
                    409,
                    "STOCK_CONFLICT",
                    "Inventory changed concurrently. Refresh and retry.",
                    refresh_required=True,
                )
            inv.refresh_from_db()

        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="INVENTORY",
            target_entity_id=f"{point_id}#{item_type}",
            action=movement,
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_version=prev_ver,
            new_version=new_ver,
            quantity_delta=delta,
            correlation_id=correlation_id,
            reason=reason,
        )
        return inv.to_dict()


def create_shelter_request(actor: Actor, payload: dict, correlation_id: str) -> dict:
    require_role(actor, ("SHELTER_COORDINATOR", "ADMIN"), "create shelter requests")
    shelter_id = _require_str(payload.get("shelterId"), "shelterId", 64)
    item_type = str(payload.get("itemType") or "")
    if item_type not in VALID_ITEM_TYPES:
        raise AppError(400, "INVALID_ITEM_TYPE", f"Invalid itemType: {item_type}")
    requested = _require_pos_int(payload.get("requested"), "requested")
    priority = str(payload.get("priority") or "HIGH")
    if priority not in VALID_PRIORITIES:
        raise AppError(400, "INVALID_PRIORITY", f"Invalid priority: {priority}")
    due_date = _require_str(payload.get("dueDate"), "dueDate", 32)
    notes = str(payload.get("notes") or "").strip()[:300]

    ddb = _ddb_store()
    if ddb:
        shelter = ddb.get_shelter(shelter_id)
        if not shelter:
            raise AppError(404, "SHELTER_NOT_FOUND", f"Shelter {shelter_id} not found.")
        return ddb.create_request(
            request_id=f"req-{uuid.uuid4().hex[:8]}",
            shelter_id=shelter_id,
            shelter_name=shelter["name"],
            item_type=item_type,
            requested=requested,
            priority=priority,
            due_date=due_date,
            notes=notes,
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            correlation_id=correlation_id,
        )

    with _TX_LOCK, transaction.atomic():
        try:
            shelter = Shelter.objects.get(shelter_id=shelter_id)
        except Shelter.DoesNotExist:
            raise AppError(404, "SHELTER_NOT_FOUND", f"Shelter {shelter_id} not found.")

        request_id = f"req-{uuid.uuid4().hex[:8]}"
        req = ShelterRequest.objects.create(
            request_id=request_id,
            shelter=shelter,
            item_type=item_type,
            requested=requested,
            fulfilled=0,
            reserved_incoming=0,
            remaining_unallocated=requested,
            priority=priority,
            due_date=due_date,
            status="OPEN",
            notes=notes,
            version=1,
        )
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="SHELTER_REQUEST",
            target_entity_id=request_id,
            action="REQUEST_CREATED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            new_state=f"OPEN ({requested} {item_type})",
            new_version=1,
            quantity_delta=requested,
            correlation_id=correlation_id,
            reason=notes or f"Requested {requested} {item_type}",
        )
        return req.to_dict()


def update_shelter_request(
    actor: Actor, request_id: str, payload: dict, correlation_id: str
) -> dict:
    require_role(actor, ("SHELTER_COORDINATOR", "ADMIN"), "update shelter requests")
    expected_version = _require_nonneg_int(payload.get("expectedVersion"), "expectedVersion")

    ddb = _ddb_store()
    if ddb:
        req = ddb.get_request(request_id)
        if not req:
            raise AppError(404, "REQUEST_NOT_FOUND", f"Request {request_id} not found.")
        if req["version"] != expected_version:
            raise AppError(
                409,
                "REQUEST_VERSION_CONFLICT",
                "This shelter request was updated concurrently. Refresh before saving.",
                refresh_required=True,
            )
        next_requested = (
            _require_pos_int(payload.get("requested"), "requested")
            if "requested" in payload
            else req["requested"]
        )
        committed = req["fulfilled"] + req["reservedIncoming"]
        if next_requested < committed:
            raise AppError(
                409,
                "DEMAND_BELOW_COMMITTED",
                f"Cannot reduce below {committed} already reserved or fulfilled units.",
                refresh_required=True,
            )
        next_priority = str(payload.get("priority") or req["priority"])
        if next_priority not in VALID_PRIORITIES:
            raise AppError(400, "INVALID_PRIORITY", f"Invalid priority: {next_priority}")
        next_status = str(payload.get("status") or req["status"])
        if next_status not in VALID_REQUEST_STATUSES:
            raise AppError(400, "INVALID_STATUS", f"Invalid status: {next_status}")
        next_notes = str(payload.get("notes") if "notes" in payload else req["notes"]).strip()[:300]
        prev_state = f"{req['status']} ({req['requested']})"
        qty_delta = next_requested - req["requested"]
        now_iso = _now().isoformat()
        try:
            updated = ddb.update_request_conditional(
                request_id=request_id,
                expected_version=expected_version,
                requested=next_requested,
                remaining_unallocated=next_requested - committed,
                priority=next_priority,
                status=next_status,
                notes=next_notes,
                now=now_iso,
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                raise AppError(
                    409,
                    "REQUEST_VERSION_CONFLICT",
                    "Shelter request changed concurrently.",
                    refresh_required=True,
                ) from exc
            raise
        active_res = [
            r["reservationId"]
            for r in ddb.list_reservations()
            if r["requestId"] == request_id
            and r["status"] in {"RESERVED", "PICKED_UP", "ISSUE_REPORTED"}
        ]
        review_required = bool(active_res) and (next_status == "CLOSED" or qty_delta < 0)
        reason_text = str(payload.get("reason") or "Shelter request updated")[:200]
        if review_required:
            reason_text = (
                f"{reason_text} [flagged {len(active_res)} active reservation(s) for review]"
            )[:300]
        ddb.put_audit(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="SHELTER_REQUEST",
            target_entity_id=request_id,
            action="REQUEST_UPDATED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_state=prev_state,
            new_state=f"{next_status} ({next_requested})",
            previous_version=expected_version,
            new_version=updated["version"],
            quantity_delta=qty_delta,
            correlation_id=correlation_id,
            reason=reason_text,
            timestamp=now_iso,
        )
        updated["reassignmentReviewRequired"] = review_required
        updated["affectedReservationIds"] = active_res if review_required else []
        return updated

    with _TX_LOCK, transaction.atomic():
        req = ShelterRequest.objects.select_related("shelter").filter(request_id=request_id).first()
        if not req:
            raise AppError(404, "REQUEST_NOT_FOUND", f"Request {request_id} not found.")
        if req.version != expected_version:
            raise AppError(
                409,
                "REQUEST_VERSION_CONFLICT",
                "This shelter request was updated concurrently. Refresh before saving.",
                refresh_required=True,
            )

        next_requested = (
            _require_pos_int(payload.get("requested"), "requested")
            if "requested" in payload
            else req.requested
        )
        committed = req.fulfilled + req.reserved_incoming
        if next_requested < committed:
            raise AppError(
                409,
                "DEMAND_BELOW_COMMITTED",
                f"Cannot reduce below {committed} already reserved or fulfilled units.",
                refresh_required=True,
            )
        next_priority = str(payload.get("priority") or req.priority)
        if next_priority not in VALID_PRIORITIES:
            raise AppError(400, "INVALID_PRIORITY", f"Invalid priority: {next_priority}")
        next_status = str(payload.get("status") or req.status)
        if next_status not in VALID_REQUEST_STATUSES:
            raise AppError(400, "INVALID_STATUS", f"Invalid status: {next_status}")
        next_notes = str(payload.get("notes") if "notes" in payload else req.notes).strip()[:300]

        prev_state = f"{req.status} ({req.requested})"
        qty_delta = next_requested - req.requested
        updated_rows = ShelterRequest.objects.filter(
            request_id=request_id, version=expected_version
        ).update(
            requested=next_requested,
            remaining_unallocated=next_requested - committed,
            priority=next_priority,
            status=next_status,
            notes=next_notes,
            version=F("version") + 1,
        )
        if updated_rows != 1:
            raise AppError(
                409,
                "REQUEST_VERSION_CONFLICT",
                "Shelter request changed concurrently.",
                refresh_required=True,
            )
        req.refresh_from_db()
        active_reservations = list(
            Reservation.objects.filter(
                request_id=request_id,
                status__in=["RESERVED", "PICKED_UP", "ISSUE_REPORTED"],
            ).values_list("reservation_id", flat=True)
        )
        review_required = bool(active_reservations) and (
            next_status == "CLOSED" or qty_delta < 0
        )
        reason_text = str(payload.get("reason") or "Shelter request updated")[:200]
        if review_required:
            reason_text = (
                f"{reason_text} [flagged {len(active_reservations)} active reservation(s) for review]"
            )[:300]
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="SHELTER_REQUEST",
            target_entity_id=request_id,
            action="REQUEST_UPDATED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_state=prev_state,
            new_state=f"{next_status} ({next_requested})",
            previous_version=expected_version,
            new_version=req.version,
            quantity_delta=qty_delta,
            correlation_id=correlation_id,
            reason=reason_text,
        )
        result = req.to_dict()
        result["reassignmentReviewRequired"] = review_required
        result["affectedReservationIds"] = active_reservations if review_required else []
        return result


def get_reservation_detail(actor: Actor, reservation_id: str) -> dict:
    """Return a single reservation with its audit trail, enforcing RBAC ownership."""
    ddb = _ddb_store()
    if ddb:
        res = ddb.get_reservation(reservation_id)
        if not res:
            raise AppError(404, "RESERVATION_NOT_FOUND", f"Reservation {reservation_id} not found.")
        if actor.role == "VOLUNTEER" and res["volunteerId"] != actor.user_id:
            raise AppError(403, "FORBIDDEN", "You can only view your own reservations.")
        if (
            actor.role == "COLLECTION_COORDINATOR"
            and actor.scope_id
            and res["pointId"] != actor.scope_id
        ):
            raise AppError(403, "FORBIDDEN", "Reservation belongs to a different collection point.")
        if (
            actor.role == "SHELTER_COORDINATOR"
            and actor.scope_id
            and res["shelterId"] != actor.scope_id
        ):
            raise AppError(403, "FORBIDDEN", "Reservation belongs to a different shelter.")
        events = list(reversed(ddb.list_audit(entity_id=reservation_id)))
        return {"reservation": res, "events": events}

    res = (
        Reservation.objects.select_related("point", "shelter", "request")
        .filter(reservation_id=reservation_id)
        .first()
    )
    if not res:
        raise AppError(404, "RESERVATION_NOT_FOUND", f"Reservation {reservation_id} not found.")
    if actor.role == "VOLUNTEER" and res.volunteer_id != actor.user_id:
        raise AppError(403, "FORBIDDEN", "You can only view your own reservations.")
    if (
        actor.role == "COLLECTION_COORDINATOR"
        and actor.scope_id
        and res.point_id != actor.scope_id
    ):
        raise AppError(403, "FORBIDDEN", "Reservation belongs to a different collection point.")
    if (
        actor.role == "SHELTER_COORDINATOR"
        and actor.scope_id
        and res.shelter_id != actor.scope_id
    ):
        raise AppError(403, "FORBIDDEN", "Reservation belongs to a different shelter.")

    events = [
        e.to_dict()
        for e in AuditEvent.objects.filter(target_entity_id=reservation_id).order_by("timestamp")
    ]
    return {"reservation": res.to_dict(), "events": events}


def reserve_stock(
    actor: Actor,
    payload: dict,
    idempotency_key: str,
    correlation_id: str,
) -> tuple[dict, bool]:
    """Atomic reservation transaction with idempotency and conditional writes."""
    require_role(actor, ("VOLUNTEER", "ADMIN"), "create reservations")
    clean_key = _require_str(idempotency_key, "Idempotency-Key header", 128)
    point_id = _require_str(payload.get("pointId"), "pointId", 64)
    request_id = _require_str(payload.get("requestId"), "requestId", 64)
    qty = _require_pos_int(payload.get("quantity"), "quantity")
    notes = str(payload.get("notes") or "").strip()[:240]

    req_hash = _request_hash(
        {"pointId": point_id, "requestId": request_id, "quantity": qty, "notes": notes}
    )

    check_stock_ver = "expectedStockVersion" in payload and payload["expectedStockVersion"] is not None
    expected_stock_ver = (
        _require_nonneg_int(payload["expectedStockVersion"], "expectedStockVersion")
        if check_stock_ver
        else None
    )
    check_req_ver = "expectedRequestVersion" in payload and payload["expectedRequestVersion"] is not None
    expected_req_ver = (
        _require_nonneg_int(payload["expectedRequestVersion"], "expectedRequestVersion")
        if check_req_ver
        else None
    )

    ddb = _ddb_store()
    if ddb:
        existing = ddb.get_idempotency(actor.user_id, clean_key)
        if existing:
            if existing.get("requestHash") != req_hash:
                raise AppError(
                    409,
                    "IDEMPOTENCY_KEY_REUSED",
                    "This Idempotency-Key was already used with a different reservation payload.",
                )
            return json.loads(existing["responseBody"]), True

        req = ddb.get_request(request_id)
        if not req:
            raise AppError(404, "REQUEST_NOT_FOUND", f"Shelter request {request_id} not found.")
        pt = ddb.get_point(point_id)
        if not pt:
            raise AppError(404, "POINT_NOT_FOUND", f"Collection point {point_id} not found.")
        inv = ddb.get_inventory(point_id, req["itemType"])
        if not inv:
            raise AppError(
                409,
                "STOCK_NOT_AVAILABLE",
                f"{pt['name']} has no usable {req['itemType']} stock.",
                refresh_required=True,
            )
        if req["status"] != "OPEN":
            raise AppError(409, "REQUEST_CLOSED", "Shelter request is no longer open.", True)
        if inv["available"] < qty:
            raise AppError(
                409,
                "INSUFFICIENT_STOCK",
                f"Only {inv['available']} usable {req['itemType']} unit(s) remain at {pt['name']}.",
                refresh_required=True,
            )
        if req["remainingUnallocated"] < qty:
            raise AppError(
                409,
                "INSUFFICIENT_DEMAND",
                f"Shelter only needs {req['remainingUnallocated']} more unit(s).",
                refresh_required=True,
            )

        now_iso = _now().isoformat()
        reservation_id = f"res-{uuid.uuid4().hex[:10]}"
        ref_code = _ref_code()
        res_dict = {
            "reservationId": reservation_id,
            "referenceCode": ref_code,
            "pointId": pt["pointId"],
            "pointName": pt["name"],
            "shelterId": req["shelterId"],
            "shelterName": req["shelterName"],
            "requestId": req["requestId"],
            "volunteerId": actor.user_id,
            "volunteerName": actor.display_name,
            "itemType": req["itemType"],
            "quantity": qty,
            "status": "RESERVED",
            "version": 1,
            "notes": notes,
            "createdAt": now_iso,
            "updatedAt": now_iso,
        }
        audit_dict = {
            "eventId": f"evt-{uuid.uuid4().hex[:10]}",
            "targetEntityType": "RESERVATION",
            "targetEntityId": reservation_id,
            "action": "RESERVATION_CREATED",
            "actorId": actor.user_id,
            "actorName": actor.display_name,
            "actorRole": actor.role,
            "previousState": f"STOCK_AVAIL={inv['available']}",
            "newState": f"RESERVED ({ref_code})",
            "previousVersion": inv["version"],
            "newVersion": inv["version"] + 1,
            "quantityDelta": -qty,
            "correlationId": correlation_id,
            "reason": f"Reserved {qty} {req['itemType']} from {pt['name']} for {req['shelterName']}",
            "timestamp": now_iso,
        }
        try:
            ddb.reserve_atomic(
                point_id=point_id,
                request_id=request_id,
                item_type=req["itemType"],
                qty=qty,
                expected_stock_ver=expected_stock_ver if check_stock_ver else None,
                expected_req_ver=expected_req_ver if check_req_ver else None,
                actor_id=actor.user_id,
                idempotency_key=clean_key,
                request_hash=req_hash,
                reservation_dict=res_dict,
                audit_dict=audit_dict,
                now=now_iso,
            )
            return res_dict, False
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "TransactionCanceledException":
                raise AppError(
                    409,
                    "RESERVATION_CONFLICT",
                    "The available quantity or shelter demand changed before this reservation could be committed. No stock was deducted.",
                    refresh_required=True,
                ) from exc
            raise

    with _TX_LOCK, transaction.atomic():
        # 1. Idempotency fast-path
        existing = IdempotencyRecord.objects.filter(
            actor_id=actor.user_id, idempotency_key=clean_key
        ).first()
        if existing:
            if existing.request_hash != req_hash:
                raise AppError(
                    409,
                    "IDEMPOTENCY_KEY_REUSED",
                    "This Idempotency-Key was already used with a different reservation payload.",
                )
            return json.loads(existing.response_body), True

        req = ShelterRequest.objects.select_related("shelter").filter(request_id=request_id).first()
        if not req:
            raise AppError(404, "REQUEST_NOT_FOUND", f"Shelter request {request_id} not found.")
        pt = CollectionPoint.objects.filter(point_id=point_id).first()
        if not pt:
            raise AppError(404, "POINT_NOT_FOUND", f"Collection point {point_id} not found.")
        inv = InventoryItem.objects.filter(point=pt, item_type=req.item_type).first()
        if not inv:
            raise AppError(
                409,
                "STOCK_NOT_AVAILABLE",
                f"{pt.name} has no usable {req.item_type} stock.",
                refresh_required=True,
            )

        if req.status != "OPEN":
            raise AppError(409, "REQUEST_CLOSED", "Shelter request is no longer open.", True)
        if inv.available < qty:
            raise AppError(
                409,
                "INSUFFICIENT_STOCK",
                f"Only {inv.available} usable {req.item_type} unit(s) remain at {pt.name}.",
                refresh_required=True,
            )
        if req.remaining_unallocated < qty:
            raise AppError(
                409,
                "INSUFFICIENT_DEMAND",
                f"Shelter only needs {req.remaining_unallocated} more unit(s).",
                refresh_required=True,
            )

        prev_avail = inv.available
        prev_ver = inv.version

        # 2. Conditional atomic update on InventoryItem
        inv_filter = {"pk": inv.pk, "available__gte": qty}
        if check_stock_ver:
            inv_filter["version"] = expected_stock_ver
        inv_updated = InventoryItem.objects.filter(**inv_filter).update(
            available=F("available") - qty,
            reserved=F("reserved") + qty,
            version=F("version") + 1,
        )
        if inv_updated != 1:
            raise AppError(
                409,
                "RESERVATION_CONFLICT",
                "The available quantity changed before this reservation could be committed. No stock was deducted.",
                refresh_required=True,
            )

        # 3. Conditional atomic update on ShelterRequest
        req_filter = {
            "pk": req.pk,
            "status": "OPEN",
            "remaining_unallocated__gte": qty,
        }
        if check_req_ver:
            req_filter["version"] = expected_req_ver
        req_updated = ShelterRequest.objects.filter(**req_filter).update(
            reserved_incoming=F("reserved_incoming") + qty,
            remaining_unallocated=F("remaining_unallocated") - qty,
            version=F("version") + 1,
        )
        if req_updated != 1:
            # Raise inside transaction.atomic() so inventory decrement rolls back completely.
            raise AppError(
                409,
                "RESERVATION_CONFLICT",
                "Shelter demand changed before this reservation could be committed. No stock was deducted.",
                refresh_required=True,
            )

        # 4. Create Reservation + IdempotencyRecord + AuditEvent
        reservation_id = f"res-{uuid.uuid4().hex[:10]}"
        ref_code = _ref_code()
        res = Reservation.objects.create(
            reservation_id=reservation_id,
            reference_code=ref_code,
            point=pt,
            shelter=req.shelter,
            request=req,
            volunteer_id=actor.user_id,
            volunteer_name=actor.display_name,
            item_type=req.item_type,
            quantity=qty,
            status="RESERVED",
            version=1,
            notes=notes,
        )
        res_dict = res.to_dict()
        IdempotencyRecord.objects.create(
            actor_id=actor.user_id,
            idempotency_key=clean_key,
            request_hash=req_hash,
            reservation_id=reservation_id,
            response_status=201,
            response_body=json.dumps(res_dict),
        )
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="RESERVATION",
            target_entity_id=reservation_id,
            action="RESERVATION_CREATED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_state=f"STOCK_AVAIL={prev_avail}",
            new_state=f"RESERVED ({ref_code})",
            previous_version=prev_ver,
            new_version=prev_ver + 1,
            quantity_delta=-qty,
            correlation_id=correlation_id,
            reason=f"Reserved {qty} {req.item_type} from {pt.name} for {req.shelter.name}",
        )
        return res_dict, False


def _get_res_or_raise(actor: Actor, reservation_id: str) -> Reservation:
    res = (
        Reservation.objects.select_related("point", "shelter", "request")
        .filter(reservation_id=reservation_id)
        .first()
    )
    if not res:
        raise AppError(404, "RESERVATION_NOT_FOUND", f"Reservation {reservation_id} not found.")
    if actor.role == "VOLUNTEER" and res.volunteer_id != actor.user_id:
        raise AppError(403, "FORBIDDEN", "Volunteers can only access their own reservations.")
    return res


def _assert_transition(current: str, target: str) -> None:
    if target not in ALLOWED_TRANSITIONS.get(current, set()):
        raise AppError(
            409,
            "INVALID_STATE_TRANSITION",
            f"Cannot transition reservation from {current} to {target}.",
            refresh_required=True,
        )


def mark_picked_up(actor: Actor, reservation_id: str, payload: dict, correlation_id: str) -> dict:
    expected_version = _require_nonneg_int(payload.get("expectedVersion"), "expectedVersion")
    ddb = _ddb_store()
    if ddb:
        res = ddb.get_reservation(reservation_id)
        if not res:
            raise AppError(404, "RESERVATION_NOT_FOUND", f"Reservation {reservation_id} not found.")
        if actor.role == "VOLUNTEER" and res["volunteerId"] != actor.user_id:
            raise AppError(403, "FORBIDDEN", "Volunteers can only access their own reservations.")
        if actor.role != "ADMIN" and res["volunteerId"] != actor.user_id:
            raise AppError(403, "FORBIDDEN", "Only the assigned volunteer or admin can mark pickup.")
        _assert_transition(res["status"], "PICKED_UP")
        now_iso = _now().isoformat()
        try:
            updated = ddb.transition_reservation_simple(
                reservation_id=reservation_id,
                expected_status="RESERVED",
                expected_version=expected_version,
                new_status="PICKED_UP",
                extra_sets={"pickedUpAt": now_iso},
                now=now_iso,
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                raise AppError(409, "VERSION_CONFLICT", "Reservation state changed.", True) from exc
            raise
        ddb.put_audit(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="RESERVATION",
            target_entity_id=reservation_id,
            action="RESERVATION_PICKED_UP",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_state="RESERVED",
            new_state="PICKED_UP",
            previous_version=expected_version,
            new_version=updated["version"],
            correlation_id=correlation_id,
            reason=str(payload.get("note") or f"Picked up at {res['pointName']}")[:200],
            timestamp=now_iso,
        )
        return updated

    with _TX_LOCK, transaction.atomic():
        res = _get_res_or_raise(actor, reservation_id)
        if actor.role != "ADMIN" and res.volunteer_id != actor.user_id:
            raise AppError(403, "FORBIDDEN", "Only the assigned volunteer or admin can mark pickup.")
        _assert_transition(res.status, "PICKED_UP")
        rows = Reservation.objects.filter(
            reservation_id=reservation_id, status="RESERVED", version=expected_version
        ).update(status="PICKED_UP", picked_up_at=_now(), version=F("version") + 1)
        if rows != 1:
            raise AppError(409, "VERSION_CONFLICT", "Reservation state changed.", True)
        res.refresh_from_db()
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="RESERVATION",
            target_entity_id=reservation_id,
            action="RESERVATION_PICKED_UP",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_state="RESERVED",
            new_state="PICKED_UP",
            previous_version=expected_version,
            new_version=res.version,
            correlation_id=correlation_id,
            reason=str(payload.get("note") or f"Picked up at {res.point.name}")[:200],
        )
        return res.to_dict()


def mark_delivered(actor: Actor, reservation_id: str, payload: dict, correlation_id: str) -> dict:
    expected_version = _require_nonneg_int(payload.get("expectedVersion"), "expectedVersion")
    ddb = _ddb_store()
    if ddb:
        res = ddb.get_reservation(reservation_id)
        if not res:
            raise AppError(404, "RESERVATION_NOT_FOUND", f"Reservation {reservation_id} not found.")
        if (
            actor.role not in {"ADMIN", "SHELTER_COORDINATOR"}
            and res["volunteerId"] != actor.user_id
        ):
            raise AppError(403, "FORBIDDEN", "Not authorized to mark delivery.")
        _assert_transition(res["status"], "DELIVERED")
        req = ddb.get_request(res["requestId"])
        if not req:
            raise AppError(404, "REQUEST_NOT_FOUND", f"Shelter request {res['requestId']} not found.")
        next_status = "FULFILLED" if req["fulfilled"] + res["quantity"] >= req["requested"] else req["status"]
        now_iso = _now().isoformat()
        audit_dict = {
            "eventId": f"evt-{uuid.uuid4().hex[:10]}",
            "targetEntityType": "RESERVATION",
            "targetEntityId": reservation_id,
            "action": "RESERVATION_DELIVERED",
            "actorId": actor.user_id,
            "actorName": actor.display_name,
            "actorRole": actor.role,
            "previousState": res["status"],
            "newState": "DELIVERED",
            "previousVersion": expected_version,
            "newVersion": expected_version + 1,
            "quantityDelta": res["quantity"],
            "correlationId": correlation_id,
            "reason": str(
                payload.get("note") or f"Delivered {res['quantity']} {res['itemType']} to {res['shelterName']}"
            )[:200],
            "timestamp": now_iso,
        }
        try:
            ddb.deliver_atomic(
                res=res,
                expected_version=expected_version,
                next_req_status=next_status,
                audit_dict=audit_dict,
                now=now_iso,
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "TransactionCanceledException":
                raise AppError(409, "VERSION_CONFLICT", "Reservation or stock state changed.", True) from exc
            raise
        return ddb.get_reservation(reservation_id) or res

    with _TX_LOCK, transaction.atomic():
        res = _get_res_or_raise(actor, reservation_id)
        if (
            actor.role not in {"ADMIN", "SHELTER_COORDINATOR"}
            and res.volunteer_id != actor.user_id
        ):
            raise AppError(403, "FORBIDDEN", "Not authorized to mark delivery.")
        _assert_transition(res.status, "DELIVERED")
        prev_status = res.status

        rows = Reservation.objects.filter(
            reservation_id=reservation_id,
            status__in=["PICKED_UP", "ISSUE_REPORTED"],
            version=expected_version,
        ).update(status="DELIVERED", delivered_at=_now(), version=F("version") + 1)
        if rows != 1:
            raise AppError(409, "VERSION_CONFLICT", "Reservation state changed.", True)

        inv_rows = InventoryItem.objects.filter(
            point_id=res.point_id, item_type=res.item_type, reserved__gte=res.quantity
        ).update(
            total_usable=F("total_usable") - res.quantity,
            reserved=F("reserved") - res.quantity,
            version=F("version") + 1,
        )
        if inv_rows != 1:
            raise AppError(409, "VERSION_CONFLICT", "Inventory reservation mismatch.", True)

        req = res.request
        next_status = "FULFILLED" if req.fulfilled + res.quantity >= req.requested else req.status
        req_rows = ShelterRequest.objects.filter(
            request_id=res.request_id, reserved_incoming__gte=res.quantity
        ).update(
            fulfilled=F("fulfilled") + res.quantity,
            reserved_incoming=F("reserved_incoming") - res.quantity,
            status=next_status,
            version=F("version") + 1,
        )
        if req_rows != 1:
            raise AppError(409, "VERSION_CONFLICT", "Shelter request accounting mismatch.", True)

        res.refresh_from_db()
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="RESERVATION",
            target_entity_id=reservation_id,
            action="RESERVATION_DELIVERED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_state=prev_status,
            new_state="DELIVERED",
            previous_version=expected_version,
            new_version=res.version,
            quantity_delta=res.quantity,
            correlation_id=correlation_id,
            reason=str(
                payload.get("note") or f"Delivered {res.quantity} {res.item_type} to {res.shelter.name}"
            )[:200],
        )
        return res.to_dict()


def report_issue(actor: Actor, reservation_id: str, payload: dict, correlation_id: str) -> dict:
    expected_version = _require_nonneg_int(payload.get("expectedVersion"), "expectedVersion")
    reason = _require_str(payload.get("reason"), "reason", 240)
    ddb = _ddb_store()
    if ddb:
        res = ddb.get_reservation(reservation_id)
        if not res:
            raise AppError(404, "RESERVATION_NOT_FOUND", f"Reservation {reservation_id} not found.")
        if actor.role != "ADMIN" and res["volunteerId"] != actor.user_id:
            raise AppError(403, "FORBIDDEN", "Only the assigned volunteer or admin can report an issue.")
        _assert_transition(res["status"], "ISSUE_REPORTED")
        now_iso = _now().isoformat()
        try:
            updated = ddb.transition_reservation_simple(
                reservation_id=reservation_id,
                expected_status="PICKED_UP",
                expected_version=expected_version,
                new_status="ISSUE_REPORTED",
                extra_sets={"issueReason": reason},
                now=now_iso,
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                raise AppError(409, "VERSION_CONFLICT", "Reservation state changed.", True) from exc
            raise
        ddb.put_audit(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="RESERVATION",
            target_entity_id=reservation_id,
            action="ISSUE_REPORTED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_state="PICKED_UP",
            new_state="ISSUE_REPORTED",
            previous_version=expected_version,
            new_version=updated["version"],
            correlation_id=correlation_id,
            reason=reason,
            timestamp=now_iso,
        )
        return updated

    with _TX_LOCK, transaction.atomic():
        res = _get_res_or_raise(actor, reservation_id)
        if actor.role != "ADMIN" and res.volunteer_id != actor.user_id:
            raise AppError(403, "FORBIDDEN", "Only the assigned volunteer or admin can report an issue.")
        _assert_transition(res.status, "ISSUE_REPORTED")
        rows = Reservation.objects.filter(
            reservation_id=reservation_id, status="PICKED_UP", version=expected_version
        ).update(status="ISSUE_REPORTED", issue_reason=reason, version=F("version") + 1)
        if rows != 1:
            raise AppError(409, "VERSION_CONFLICT", "Reservation state changed.", True)
        res.refresh_from_db()
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="RESERVATION",
            target_entity_id=reservation_id,
            action="ISSUE_REPORTED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_state="PICKED_UP",
            new_state="ISSUE_REPORTED",
            previous_version=expected_version,
            new_version=res.version,
            correlation_id=correlation_id,
            reason=reason,
        )
        return res.to_dict()


def cancel_reservation(
    actor: Actor, reservation_id: str, payload: dict, correlation_id: str
) -> dict:
    expected_version = _require_nonneg_int(payload.get("expectedVersion"), "expectedVersion")
    reason = str(payload.get("reason") or "Cancelled and released back to pool").strip()[:240]

    ddb = _ddb_store()
    if ddb:
        res = ddb.get_reservation(reservation_id)
        if not res:
            raise AppError(404, "RESERVATION_NOT_FOUND", f"Reservation {reservation_id} not found.")
        if (
            actor.role not in {"ADMIN", "COLLECTION_COORDINATOR"}
            and res["volunteerId"] != actor.user_id
        ):
            raise AppError(403, "FORBIDDEN", "Not authorized to cancel this reservation.")
        if res["status"] == "ISSUE_REPORTED" and actor.role != "ADMIN":
            raise AppError(
                403, "FORBIDDEN", "Only an admin can cancel a reservation with an open issue."
            )
        _assert_transition(res["status"], "CANCELLED")
        now_iso = _now().isoformat()
        audit_dict = {
            "eventId": f"evt-{uuid.uuid4().hex[:10]}",
            "targetEntityType": "RESERVATION",
            "targetEntityId": reservation_id,
            "action": "RESERVATION_CANCELLED",
            "actorId": actor.user_id,
            "actorName": actor.display_name,
            "actorRole": actor.role,
            "previousState": res["status"],
            "newState": "CANCELLED",
            "previousVersion": expected_version,
            "newVersion": expected_version + 1,
            "quantityDelta": res["quantity"],
            "correlationId": correlation_id,
            "reason": reason,
            "timestamp": now_iso,
        }
        try:
            ddb.cancel_atomic(
                res=res,
                expected_version=expected_version,
                reason=reason,
                audit_dict=audit_dict,
                now=now_iso,
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "TransactionCanceledException":
                raise AppError(
                    409,
                    "CANCEL_CONFLICT",
                    "Reservation was already cancelled or modified. Stock was not released twice.",
                    refresh_required=True,
                ) from exc
            raise
        return ddb.get_reservation(reservation_id) or res

    with _TX_LOCK, transaction.atomic():
        res = _get_res_or_raise(actor, reservation_id)
        if (
            actor.role not in {"ADMIN", "COLLECTION_COORDINATOR"}
            and res.volunteer_id != actor.user_id
        ):
            raise AppError(403, "FORBIDDEN", "Not authorized to cancel this reservation.")
        if res.status == "ISSUE_REPORTED" and actor.role != "ADMIN":
            raise AppError(
                403, "FORBIDDEN", "Only an admin can cancel a reservation with an open issue."
            )
        _assert_transition(res.status, "CANCELLED")
        prev_status = res.status

        rows = Reservation.objects.filter(
            reservation_id=reservation_id,
            status__in=["RESERVED", "ISSUE_REPORTED"],
            version=expected_version,
        ).update(
            status="CANCELLED",
            cancel_reason=reason,
            cancelled_at=_now(),
            version=F("version") + 1,
        )
        if rows != 1:
            raise AppError(
                409,
                "CANCEL_CONFLICT",
                "Reservation was already cancelled or modified. Stock was not released twice.",
                refresh_required=True,
            )

        InventoryItem.objects.filter(
            point_id=res.point_id, item_type=res.item_type, reserved__gte=res.quantity
        ).update(
            available=F("available") + res.quantity,
            reserved=F("reserved") - res.quantity,
            version=F("version") + 1,
        )
        ShelterRequest.objects.filter(
            request_id=res.request_id, reserved_incoming__gte=res.quantity
        ).update(
            reserved_incoming=F("reserved_incoming") - res.quantity,
            remaining_unallocated=F("remaining_unallocated") + res.quantity,
            version=F("version") + 1,
        )

        res.refresh_from_db()
        AuditEvent.objects.create(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="RESERVATION",
            target_entity_id=reservation_id,
            action="RESERVATION_CANCELLED",
            actor_id=actor.user_id,
            actor_name=actor.display_name,
            actor_role=actor.role,
            previous_state=prev_status,
            new_state="CANCELLED",
            previous_version=expected_version,
            new_version=res.version,
            quantity_delta=res.quantity,
            correlation_id=correlation_id,
            reason=reason,
        )
        return res.to_dict()
