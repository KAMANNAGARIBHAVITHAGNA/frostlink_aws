"""
Scan-free, Delete-free, strongly consistent DynamoDB operational store for FrostLink.
Uses the single table (`DYNAMODB_TABLE_NAME`) with PK/SK partitions:
  - META#SEED / V1                         (one-time atomic seed marker)
  - COLL#POINTS / POINT#<point_id>         (CollectionPoint)
  - COLL#INVENTORY / <point_id>#<itemType> (InventoryItem)
  - COLL#SHELTERS / SHELTER#<shelter_id>   (Shelter)
  - COLL#REQUESTS / REQUEST#<request_id>   (ShelterRequest)
  - COLL#RESERVATIONS / RES#<res_id>       (Reservation)
  - COLL#AUDIT / <ts_iso>#<event_id>       (AuditEvent, newest first via ScanIndexForward=False)
  - IDEMP#<actor_id> / <idempotency_key>   (IdempotencyRecord with 72h TTL)

Requires only GetItem, PutItem, UpdateItem, Query, ConditionCheckItem IAM actions.
All reads use ConsistentRead=True so refreshes across Lambda containers never see stale state.
"""
import json
import time
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError

IDEMPOTENCY_TTL_SECONDS = 72 * 3600

PK_POINTS = "COLL#POINTS"
PK_INVENTORY = "COLL#INVENTORY"
PK_SHELTERS = "COLL#SHELTERS"
PK_REQUESTS = "COLL#REQUESTS"
PK_RESERVATIONS = "COLL#RESERVATIONS"
PK_AUDIT = "COLL#AUDIT"

_STORE_CACHE: dict[str, "DynamoDbOpsStore"] = {}


def get_ops_store(table_name: str) -> "DynamoDbOpsStore":
    store = _STORE_CACHE.get(table_name)
    if store is None:
        store = DynamoDbOpsStore(table_name)
        _STORE_CACHE[table_name] = store
    return store


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _to_int(val: Any, default: int = 0) -> int:
    if val is None:
        return default
    if isinstance(val, Decimal):
        return int(val)
    return int(val)


def _ddb_point(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "pointId": item["pointId"],
        "name": item["name"],
        "address": item["address"],
        "contactLabel": item.get("contactLabel", "Coordinator Desk"),
        "status": item.get("status", "ACTIVE"),
        "createdAt": item.get("createdAt", ""),
        "updatedAt": item.get("updatedAt", ""),
    }


def _ddb_inventory(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "pointId": item["pointId"],
        "pointName": item.get("pointName", item["pointId"]),
        "itemType": item["itemType"],
        "totalUsable": _to_int(item.get("totalUsable")),
        "available": _to_int(item.get("available")),
        "reserved": _to_int(item.get("reserved")),
        "damaged": _to_int(item.get("damaged")),
        "conditionNote": item.get("conditionNote", "Checked & usable"),
        "version": _to_int(item.get("version"), 1),
        "updatedAt": item.get("updatedAt", ""),
    }


def _ddb_shelter(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "shelterId": item["shelterId"],
        "name": item["name"],
        "address": item["address"],
        "contactLabel": item.get("contactLabel", "Intake Lead"),
        "status": item.get("status", "ACTIVE"),
        "createdAt": item.get("createdAt", ""),
        "updatedAt": item.get("updatedAt", ""),
    }


def _ddb_request(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "requestId": item["requestId"],
        "shelterId": item["shelterId"],
        "shelterName": item.get("shelterName", item["shelterId"]),
        "itemType": item["itemType"],
        "requested": _to_int(item.get("requested")),
        "fulfilled": _to_int(item.get("fulfilled")),
        "reservedIncoming": _to_int(item.get("reservedIncoming")),
        "remainingUnallocated": _to_int(item.get("remainingUnallocated")),
        "priority": item.get("priority", "HIGH"),
        "dueDate": item.get("dueDate", ""),
        "status": item.get("status", "OPEN"),
        "notes": item.get("notes", ""),
        "version": _to_int(item.get("version"), 1),
        "createdAt": item.get("createdAt", ""),
        "updatedAt": item.get("updatedAt", ""),
    }


def _ddb_reservation(item: dict[str, Any]) -> dict[str, Any]:
    data: dict[str, Any] = {
        "reservationId": item["reservationId"],
        "referenceCode": item["referenceCode"],
        "pointId": item["pointId"],
        "pointName": item.get("pointName", item["pointId"]),
        "shelterId": item["shelterId"],
        "shelterName": item.get("shelterName", item["shelterId"]),
        "requestId": item["requestId"],
        "volunteerId": item["volunteerId"],
        "volunteerName": item.get("volunteerName", ""),
        "itemType": item["itemType"],
        "quantity": _to_int(item.get("quantity")),
        "status": item.get("status", "RESERVED"),
        "version": _to_int(item.get("version"), 1),
        "notes": item.get("notes", ""),
        "createdAt": item.get("createdAt", ""),
        "updatedAt": item.get("updatedAt", ""),
    }
    for opt in ("issueReason", "cancelReason", "pickedUpAt", "deliveredAt", "cancelledAt"):
        if item.get(opt):
            data[opt] = item[opt]
    return data


def _ddb_audit(item: dict[str, Any]) -> dict[str, Any]:
    data: dict[str, Any] = {
        "eventId": item["eventId"],
        "targetEntityType": item["targetEntityType"],
        "targetEntityId": item["targetEntityId"],
        "action": item["action"],
        "actorId": item["actorId"],
        "actorName": item.get("actorName", ""),
        "actorRole": item.get("actorRole", ""),
        "timestamp": item.get("timestamp", ""),
        "correlationId": item.get("correlationId", ""),
    }
    if item.get("previousState"):
        data["previousState"] = item["previousState"]
    if item.get("newState"):
        data["newState"] = item["newState"]
    if item.get("previousVersion") is not None:
        data["previousVersion"] = _to_int(item["previousVersion"])
    if item.get("newVersion") is not None:
        data["newVersion"] = _to_int(item["newVersion"])
    if item.get("quantityDelta") is not None:
        data["quantityDelta"] = _to_int(item["quantityDelta"])
    if item.get("reason"):
        data["reason"] = item["reason"]
    return data


def _low_level_audit_item(item: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {
        "PK": {"S": PK_AUDIT},
        "SK": {"S": f"{item['timestamp']}#{item['eventId']}"},
        "eventId": {"S": item["eventId"]},
        "targetEntityType": {"S": item["targetEntityType"]},
        "targetEntityId": {"S": item["targetEntityId"]},
        "action": {"S": item["action"]},
        "actorId": {"S": item["actorId"]},
        "actorName": {"S": item.get("actorName", "")},
        "actorRole": {"S": item.get("actorRole", "")},
        "timestamp": {"S": item["timestamp"]},
        "correlationId": {"S": item.get("correlationId", "")},
    }
    for sfield in ("previousState", "newState", "reason"):
        if item.get(sfield):
            out[sfield] = {"S": str(item[sfield])}
    for nfield in ("previousVersion", "newVersion", "quantityDelta"):
        if item.get(nfield) is not None:
            out[nfield] = {"N": str(int(item[nfield]))}
    return out


class DynamoDbOpsStore:
    def __init__(self, table_name: str):
        self.table_name = table_name
        self.table = boto3.resource("dynamodb").Table(table_name)
        self.client = boto3.client("dynamodb")

    def _query_all(self, pk: str, scan_forward: bool = True) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        kwargs: dict[str, Any] = {
            "KeyConditionExpression": Key("PK").eq(pk),
            "ConsistentRead": True,
            "ScanIndexForward": scan_forward,
        }
        while True:
            resp = self.table.query(**kwargs)
            items.extend(resp.get("Items", []))
            lek = resp.get("LastEvaluatedKey")
            if not lek:
                break
            kwargs["ExclusiveStartKey"] = lek
        return items

    # ── One-time atomic seed ───────────────────────────────────────────────────
    def ensure_seeded(self) -> None:
        resp = self.table.get_item(
            Key={"PK": "META#SEED", "SK": "V1"},
            ConsistentRead=True,
        )
        if resp.get("Item"):
            return
        now = _now_iso()
        try:
            self.table.put_item(
                Item={"PK": "META#SEED", "SK": "V1", "seededAt": now},
                ConditionExpression="attribute_not_exists(PK)",
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                return
            raise

        points = [
            {
                "PK": PK_POINTS,
                "SK": "POINT#pt-central",
                "pointId": "pt-central",
                "name": "Central Hub (Demo)",
                "address": "14 Station Road, Sector 4",
                "contactLabel": "Desk A · Demo",
                "status": "ACTIVE",
                "createdAt": now,
                "updatedAt": now,
            },
            {
                "PK": PK_POINTS,
                "SK": "POINT#pt-east",
                "pointId": "pt-east",
                "name": "Eastside Community Hall (Demo)",
                "address": "29 Riverfront Drive",
                "contactLabel": "Store Room · Demo",
                "status": "ACTIVE",
                "createdAt": now,
                "updatedAt": now,
            },
            {
                "PK": PK_POINTS,
                "SK": "POINT#pt-south",
                "pointId": "pt-south",
                "name": "South Library Annex (Demo)",
                "address": "5 Park Avenue, South Wing",
                "contactLabel": "Volunteer Counter · Demo",
                "status": "ACTIVE",
                "createdAt": now,
                "updatedAt": now,
            },
        ]
        for p in points:
            self.table.put_item(Item=p, ConditionExpression="attribute_not_exists(PK)")

        shelters = [
            {
                "PK": PK_SHELTERS,
                "SK": "SHELTER#sh-north",
                "shelterId": "sh-north",
                "name": "Northgate Night Shelter (Demo)",
                "address": "82 Market Lane, Old Town",
                "contactLabel": "Intake Lead · Demo",
                "status": "ACTIVE",
                "createdAt": now,
                "updatedAt": now,
            },
            {
                "PK": PK_SHELTERS,
                "SK": "SHELTER#sh-harbor",
                "shelterId": "sh-harbor",
                "name": "Harborview Family Refuge (Demo)",
                "address": "11 Dockyard Terrace",
                "contactLabel": "Night Desk · Demo",
                "status": "ACTIVE",
                "createdAt": now,
                "updatedAt": now,
            },
            {
                "PK": PK_SHELTERS,
                "SK": "SHELTER#sh-civic",
                "shelterId": "sh-civic",
                "name": "Civic Hall Winter Warmth (Demo)",
                "address": "3 Town Square",
                "contactLabel": "Floor Manager · Demo",
                "status": "ACTIVE",
                "createdAt": now,
                "updatedAt": now,
            },
        ]
        for s in shelters:
            self.table.put_item(Item=s, ConditionExpression="attribute_not_exists(PK)")

        inventory = [
            ("pt-central", "Central Hub (Demo)", "BLANKET", 13, 10, 3, 2, "Washed fleece & wool blankets; 2 torn quarantined", 2),
            ("pt-central", "Central Hub (Demo)", "JACKET", 14, 14, 0, 1, "Mixed adult L/XL insulated jackets", 1),
            ("pt-east", "Eastside Community Hall (Demo)", "BLANKET", 18, 18, 0, 0, "Sealed thermal blankets", 1),
            ("pt-east", "Eastside Community Hall (Demo)", "THERMAL_KIT", 12, 12, 0, 0, "Hat, gloves & neck warmer sets", 1),
            ("pt-south", "South Library Annex (Demo)", "JACKET", 9, 9, 0, 0, "Kids & medium adult winter coats", 1),
            ("pt-south", "South Library Annex (Demo)", "SOCKS_PACK", 24, 24, 0, 0, "New thermal wool socks (3-pair packs)", 1),
        ]
        for pid, pname, itype, tu, av, rs, dm, note, ver in inventory:
            self.table.put_item(
                Item={
                    "PK": PK_INVENTORY,
                    "SK": f"{pid}#{itype}",
                    "pointId": pid,
                    "pointName": pname,
                    "itemType": itype,
                    "totalUsable": tu,
                    "available": av,
                    "reserved": rs,
                    "damaged": dm,
                    "conditionNote": note,
                    "version": ver,
                    "updatedAt": now,
                },
                ConditionExpression="attribute_not_exists(PK)",
            )

        reqs = [
            ("req-001", "sh-north", "Northgate Night Shelter (Demo)", "BLANKET", 18, 3, 3, 12, "CRITICAL", "2026-12-20", "OPEN", "Overnight drop below 5°C; intake expects additional arrivals after 8 PM.", 2),
            ("req-002", "sh-harbor", "Harborview Family Refuge (Demo)", "JACKET", 12, 2, 0, 10, "HIGH", "2026-12-21", "OPEN", "Adult medium & large waterproof jackets preferred.", 1),
            ("req-003", "sh-civic", "Civic Hall Winter Warmth (Demo)", "THERMAL_KIT", 10, 0, 0, 10, "HIGH", "2026-12-21", "OPEN", "Evening outreach distribution at Town Square.", 1),
            ("req-004", "sh-harbor", "Harborview Family Refuge (Demo)", "SOCKS_PACK", 15, 0, 0, 15, "NORMAL", "2026-12-22", "OPEN", "Standard restock for weekend.", 1),
        ]
        for rid, sid, sname, itype, rq, fl, ri, rem, pri, due, st, notes, ver in reqs:
            self.table.put_item(
                Item={
                    "PK": PK_REQUESTS,
                    "SK": f"REQUEST#{rid}",
                    "requestId": rid,
                    "shelterId": sid,
                    "shelterName": sname,
                    "itemType": itype,
                    "requested": rq,
                    "fulfilled": fl,
                    "reservedIncoming": ri,
                    "remainingUnallocated": rem,
                    "priority": pri,
                    "dueDate": due,
                    "status": st,
                    "notes": notes,
                    "version": ver,
                    "createdAt": now,
                    "updatedAt": now,
                },
                ConditionExpression="attribute_not_exists(PK)",
            )

        self.table.put_item(
            Item={
                "PK": PK_RESERVATIONS,
                "SK": "RES#res-seed-101",
                "reservationId": "res-seed-101",
                "referenceCode": "FR-000101",
                "pointId": "pt-central",
                "pointName": "Central Hub (Demo)",
                "shelterId": "sh-north",
                "shelterName": "Northgate Night Shelter (Demo)",
                "requestId": "req-001",
                "volunteerId": "demo-vol-asha",
                "volunteerName": "Asha Patel (Demo)",
                "itemType": "BLANKET",
                "quantity": 3,
                "status": "RESERVED",
                "version": 1,
                "notes": "Demo seeded pickup awaiting volunteer arrival.",
                "createdAt": now,
                "updatedAt": now,
            },
            ConditionExpression="attribute_not_exists(PK)",
        )

        self.put_audit(
            event_id="evt-seed-001",
            target_entity_type="INVENTORY",
            target_entity_id="pt-central#BLANKET",
            action="DONATION_ADDED",
            actor_id="demo-coord-central",
            actor_name="Meera Nair (Demo)",
            actor_role="COLLECTION_COORDINATOR",
            new_state="AVAILABLE=13",
            new_version=1,
            quantity_delta=13,
            correlation_id="seed_init_001",
            reason="Initial demo seed inventory",
            timestamp=now,
        )
        self.put_audit(
            event_id="evt-seed-002",
            target_entity_type="RESERVATION",
            target_entity_id="res-seed-101",
            action="RESERVATION_CREATED",
            actor_id="demo-vol-asha",
            actor_name="Asha Patel (Demo)",
            actor_role="VOLUNTEER",
            previous_version=1,
            new_version=2,
            new_state="RESERVED",
            quantity_delta=-3,
            correlation_id="seed_res_001",
            reason="Demo seeded reservation for 3 blankets",
            timestamp=now,
        )

    # ── Reads (all strongly consistent Query/GetItem) ──────────────────────────
    def list_points(self) -> list[dict[str, Any]]:
        return sorted(
            (_ddb_point(i) for i in self._query_all(PK_POINTS)),
            key=lambda p: p["name"].lower(),
        )

    def get_point(self, point_id: str) -> dict[str, Any] | None:
        resp = self.table.get_item(
            Key={"PK": PK_POINTS, "SK": f"POINT#{point_id}"},
            ConsistentRead=True,
        )
        item = resp.get("Item")
        return _ddb_point(item) if item else None

    def list_inventory(self, point_id: str | None = None) -> list[dict[str, Any]]:
        if point_id:
            resp = self.table.query(
                KeyConditionExpression=Key("PK").eq(PK_INVENTORY) & Key("SK").begins_with(f"{point_id}#"),
                ConsistentRead=True,
            )
            items = resp.get("Items", [])
        else:
            items = self._query_all(PK_INVENTORY)
        return sorted(
            (_ddb_inventory(i) for i in items),
            key=lambda x: (x["pointName"].lower(), x["itemType"]),
        )

    def get_inventory(self, point_id: str, item_type: str) -> dict[str, Any] | None:
        resp = self.table.get_item(
            Key={"PK": PK_INVENTORY, "SK": f"{point_id}#{item_type}"},
            ConsistentRead=True,
        )
        item = resp.get("Item")
        return _ddb_inventory(item) if item else None

    def list_shelters(self) -> list[dict[str, Any]]:
        return sorted(
            (_ddb_shelter(i) for i in self._query_all(PK_SHELTERS)),
            key=lambda s: s["name"].lower(),
        )

    def get_shelter(self, shelter_id: str) -> dict[str, Any] | None:
        resp = self.table.get_item(
            Key={"PK": PK_SHELTERS, "SK": f"SHELTER#{shelter_id}"},
            ConsistentRead=True,
        )
        item = resp.get("Item")
        return _ddb_shelter(item) if item else None

    def list_requests(self, status_filter: str = "") -> list[dict[str, Any]]:
        items = [_ddb_request(i) for i in self._query_all(PK_REQUESTS)]
        sf = status_filter.upper()
        if sf and sf != "ALL":
            items = [r for r in items if r["status"] == sf]
        rank = {"CRITICAL": 0, "HIGH": 1, "NORMAL": 2}
        return sorted(items, key=lambda r: (rank.get(r["priority"], 3), r["dueDate"]))

    def get_request(self, request_id: str) -> dict[str, Any] | None:
        resp = self.table.get_item(
            Key={"PK": PK_REQUESTS, "SK": f"REQUEST#{request_id}"},
            ConsistentRead=True,
        )
        item = resp.get("Item")
        return _ddb_request(item) if item else None

    def list_reservations(self) -> list[dict[str, Any]]:
        return sorted(
            (_ddb_reservation(i) for i in self._query_all(PK_RESERVATIONS)),
            key=lambda r: r.get("createdAt", ""),
            reverse=True,
        )

    def get_reservation(self, reservation_id: str) -> dict[str, Any] | None:
        resp = self.table.get_item(
            Key={"PK": PK_RESERVATIONS, "SK": f"RES#{reservation_id}"},
            ConsistentRead=True,
        )
        item = resp.get("Item")
        return _ddb_reservation(item) if item else None

    def list_audit(self, entity_id: str | None = None, actor_id: str | None = None) -> list[dict[str, Any]]:
        items = [_ddb_audit(i) for i in self._query_all(PK_AUDIT, scan_forward=False)]
        if entity_id:
            items = [e for e in items if e["targetEntityId"] == entity_id]
        if actor_id:
            items = [e for e in items if e["actorId"] == actor_id]
        return items

    def get_idempotency(self, actor_id: str, key: str) -> dict[str, Any] | None:
        resp = self.table.get_item(
            Key={"PK": f"IDEMP#{actor_id}", "SK": key},
            ConsistentRead=True,
        )
        return resp.get("Item")

    # ── Writes ─────────────────────────────────────────────────────────────────
    def put_audit(
        self,
        *,
        event_id: str,
        target_entity_type: str,
        target_entity_id: str,
        action: str,
        actor_id: str,
        actor_name: str,
        actor_role: str,
        correlation_id: str,
        previous_state: str = "",
        new_state: str = "",
        previous_version: int | None = None,
        new_version: int | None = None,
        quantity_delta: int | None = None,
        reason: str = "",
        timestamp: str | None = None,
    ) -> dict[str, Any]:
        ts = timestamp or _now_iso()
        item: dict[str, Any] = {
            "PK": PK_AUDIT,
            "SK": f"{ts}#{event_id}",
            "eventId": event_id,
            "targetEntityType": target_entity_type,
            "targetEntityId": target_entity_id,
            "action": action,
            "actorId": actor_id,
            "actorName": actor_name,
            "actorRole": actor_role,
            "timestamp": ts,
            "correlationId": correlation_id,
        }
        if previous_state:
            item["previousState"] = previous_state
        if new_state:
            item["newState"] = new_state
        if previous_version is not None:
            item["previousVersion"] = previous_version
        if new_version is not None:
            item["newVersion"] = new_version
        if quantity_delta is not None:
            item["quantityDelta"] = quantity_delta
        if reason:
            item["reason"] = reason
        self.table.put_item(Item=item)
        return _ddb_audit(item)

    def create_point(
        self,
        *,
        point_id: str,
        name: str,
        address: str,
        contact_label: str,
        actor_id: str,
        actor_name: str,
        actor_role: str,
        correlation_id: str,
    ) -> dict[str, Any]:
        now = _now_iso()
        item = {
            "PK": PK_POINTS,
            "SK": f"POINT#{point_id}",
            "pointId": point_id,
            "name": name,
            "address": address,
            "contactLabel": contact_label,
            "status": "ACTIVE",
            "createdAt": now,
            "updatedAt": now,
        }
        self.table.put_item(Item=item, ConditionExpression="attribute_not_exists(PK)")
        self.put_audit(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="COLLECTION_POINT",
            target_entity_id=point_id,
            action="COLLECTION_POINT_CREATED",
            actor_id=actor_id,
            actor_name=actor_name,
            actor_role=actor_role,
            new_state="ACTIVE",
            correlation_id=correlation_id,
            reason=f"Created {name}",
            timestamp=now,
        )
        return _ddb_point(item)

    def put_inventory_new(
        self,
        *,
        point_id: str,
        point_name: str,
        item_type: str,
        qty: int,
        condition_note: str,
        now: str,
    ) -> dict[str, Any]:
        item = {
            "PK": PK_INVENTORY,
            "SK": f"{point_id}#{item_type}",
            "pointId": point_id,
            "pointName": point_name,
            "itemType": item_type,
            "totalUsable": qty,
            "available": qty,
            "reserved": 0,
            "damaged": 0,
            "conditionNote": condition_note or "Checked & usable",
            "version": 1,
            "updatedAt": now,
        }
        self.table.put_item(Item=item, ConditionExpression="attribute_not_exists(PK)")
        return _ddb_inventory(item)

    def update_inventory_movement(
        self,
        *,
        point_id: str,
        item_type: str,
        expected_version: int,
        total_delta: int,
        available_delta: int,
        damaged_delta: int,
        require_available: int | None,
        now: str,
    ) -> dict[str, Any]:
        cond = "version = :exp"
        expr_vals: dict[str, Any] = {
            ":exp": expected_version,
            ":td": total_delta,
            ":ad": available_delta,
            ":dd": damaged_delta,
            ":one": 1,
            ":now": now,
        }
        if require_available is not None:
            cond += " AND available >= :req"
            expr_vals[":req"] = require_available
        resp = self.table.update_item(
            Key={"PK": PK_INVENTORY, "SK": f"{point_id}#{item_type}"},
            UpdateExpression=(
                "SET updatedAt = :now "
                "ADD totalUsable :td, available :ad, damaged :dd, version :one"
            ),
            ConditionExpression=cond,
            ExpressionAttributeValues=expr_vals,
            ReturnValues="ALL_NEW",
        )
        return _ddb_inventory(resp["Attributes"])

    def create_request(
        self,
        *,
        request_id: str,
        shelter_id: str,
        shelter_name: str,
        item_type: str,
        requested: int,
        priority: str,
        due_date: str,
        notes: str,
        actor_id: str,
        actor_name: str,
        actor_role: str,
        correlation_id: str,
    ) -> dict[str, Any]:
        now = _now_iso()
        item = {
            "PK": PK_REQUESTS,
            "SK": f"REQUEST#{request_id}",
            "requestId": request_id,
            "shelterId": shelter_id,
            "shelterName": shelter_name,
            "itemType": item_type,
            "requested": requested,
            "fulfilled": 0,
            "reservedIncoming": 0,
            "remainingUnallocated": requested,
            "priority": priority,
            "dueDate": due_date,
            "status": "OPEN",
            "notes": notes,
            "version": 1,
            "createdAt": now,
            "updatedAt": now,
        }
        self.table.put_item(Item=item, ConditionExpression="attribute_not_exists(PK)")
        self.put_audit(
            event_id=f"evt-{uuid.uuid4().hex[:10]}",
            target_entity_type="SHELTER_REQUEST",
            target_entity_id=request_id,
            action="REQUEST_CREATED",
            actor_id=actor_id,
            actor_name=actor_name,
            actor_role=actor_role,
            new_state=f"OPEN ({requested} {item_type})",
            new_version=1,
            quantity_delta=requested,
            correlation_id=correlation_id,
            reason=notes or f"Requested {requested} {item_type}",
            timestamp=now,
        )
        return _ddb_request(item)

    def update_request_conditional(
        self,
        *,
        request_id: str,
        expected_version: int,
        requested: int,
        remaining_unallocated: int,
        priority: str,
        status: str,
        notes: str,
        now: str,
    ) -> dict[str, Any]:
        resp = self.table.update_item(
            Key={"PK": PK_REQUESTS, "SK": f"REQUEST#{request_id}"},
            UpdateExpression=(
                "SET requested = :rq, remainingUnallocated = :rem, priority = :pri, "
                "#st = :st, notes = :notes, updatedAt = :now "
                "ADD version :one"
            ),
            ConditionExpression="version = :exp",
            ExpressionAttributeNames={"#st": "status"},
            ExpressionAttributeValues={
                ":rq": requested,
                ":rem": remaining_unallocated,
                ":pri": priority,
                ":st": status,
                ":notes": notes,
                ":now": now,
                ":one": 1,
                ":exp": expected_version,
            },
            ReturnValues="ALL_NEW",
        )
        return _ddb_request(resp["Attributes"])

    def reserve_atomic(
        self,
        *,
        point_id: str,
        request_id: str,
        item_type: str,
        qty: int,
        expected_stock_ver: int | None,
        expected_req_ver: int | None,
        actor_id: str,
        idempotency_key: str,
        request_hash: str,
        reservation_dict: dict[str, Any],
        audit_dict: dict[str, Any],
        now: str,
    ) -> None:
        inv_cond = "available >= :posQty"
        inv_vals: dict[str, Any] = {
            ":now": {"S": now},
            ":negQty": {"N": str(-qty)},
            ":posQty": {"N": str(qty)},
            ":one": {"N": "1"},
        }
        if expected_stock_ver is not None:
            inv_cond += " AND version = :expVer"
            inv_vals[":expVer"] = {"N": str(expected_stock_ver)}

        req_cond = "#st = :open AND remainingUnallocated >= :posQty"
        req_vals: dict[str, Any] = {
            ":open": {"S": "OPEN"},
            ":now": {"S": now},
            ":negQty": {"N": str(-qty)},
            ":posQty": {"N": str(qty)},
            ":one": {"N": "1"},
        }
        if expected_req_ver is not None:
            req_cond += " AND version = :expVer"
            req_vals[":expVer"] = {"N": str(expected_req_ver)}

        res_item = {
            "PK": {"S": PK_RESERVATIONS},
            "SK": {"S": f"RES#{reservation_dict['reservationId']}"},
            "reservationId": {"S": reservation_dict["reservationId"]},
            "referenceCode": {"S": reservation_dict["referenceCode"]},
            "pointId": {"S": reservation_dict["pointId"]},
            "pointName": {"S": reservation_dict["pointName"]},
            "shelterId": {"S": reservation_dict["shelterId"]},
            "shelterName": {"S": reservation_dict["shelterName"]},
            "requestId": {"S": reservation_dict["requestId"]},
            "volunteerId": {"S": reservation_dict["volunteerId"]},
            "volunteerName": {"S": reservation_dict["volunteerName"]},
            "itemType": {"S": reservation_dict["itemType"]},
            "quantity": {"N": str(qty)},
            "status": {"S": "RESERVED"},
            "version": {"N": "1"},
            "notes": {"S": reservation_dict.get("notes", "")},
            "createdAt": {"S": now},
            "updatedAt": {"S": now},
        }

        self.client.transact_write_items(
            TransactItems=[
                {
                    "Update": {
                        "TableName": self.table_name,
                        "Key": {"PK": {"S": PK_INVENTORY}, "SK": {"S": f"{point_id}#{item_type}"}},
                        "UpdateExpression": (
                            "SET updatedAt = :now "
                            "ADD available :negQty, reserved :posQty, version :one"
                        ),
                        "ConditionExpression": inv_cond,
                        "ExpressionAttributeValues": inv_vals,
                    }
                },
                {
                    "Update": {
                        "TableName": self.table_name,
                        "Key": {"PK": {"S": PK_REQUESTS}, "SK": {"S": f"REQUEST#{request_id}"}},
                        "UpdateExpression": (
                            "SET updatedAt = :now "
                            "ADD reservedIncoming :posQty, remainingUnallocated :negQty, version :one"
                        ),
                        "ConditionExpression": req_cond,
                        "ExpressionAttributeNames": {"#st": "status"},
                        "ExpressionAttributeValues": req_vals,
                    }
                },
                {
                    "Put": {
                        "TableName": self.table_name,
                        "Item": res_item,
                        "ConditionExpression": "attribute_not_exists(PK)",
                    }
                },
                {
                    "Put": {
                        "TableName": self.table_name,
                        "Item": {
                            "PK": {"S": f"IDEMP#{actor_id}"},
                            "SK": {"S": idempotency_key},
                            "requestHash": {"S": request_hash},
                            "reservationId": {"S": reservation_dict["reservationId"]},
                            "responseBody": {"S": json.dumps(reservation_dict)},
                            "createdAt": {"S": now},
                            "expiresAt": {"N": str(int(time.time()) + IDEMPOTENCY_TTL_SECONDS)},
                        },
                        "ConditionExpression": "attribute_not_exists(PK)",
                    }
                },
                {
                    "Put": {
                        "TableName": self.table_name,
                        "Item": _low_level_audit_item(audit_dict),
                    }
                },
            ]
        )

    def transition_reservation_simple(
        self,
        *,
        reservation_id: str,
        expected_status: str,
        expected_version: int,
        new_status: str,
        extra_sets: dict[str, Any],
        now: str,
    ) -> dict[str, Any]:
        expr = "SET #st = :nst, updatedAt = :now"
        names = {"#st": "status"}
        vals: dict[str, Any] = {
            ":nst": new_status,
            ":now": now,
            ":one": 1,
            ":exp": expected_version,
            ":est": expected_status,
        }
        for idx, (k, v) in enumerate(extra_sets.items()):
            nk = f"#f{idx}"
            vk = f":v{idx}"
            names[nk] = k
            vals[vk] = v
            expr += f", {nk} = {vk}"
        expr += " ADD version :one"
        resp = self.table.update_item(
            Key={"PK": PK_RESERVATIONS, "SK": f"RES#{reservation_id}"},
            UpdateExpression=expr,
            ConditionExpression="#st = :est AND version = :exp",
            ExpressionAttributeNames=names,
            ExpressionAttributeValues=vals,
            ReturnValues="ALL_NEW",
        )
        return _ddb_reservation(resp["Attributes"])

    def deliver_atomic(
        self,
        *,
        res: dict[str, Any],
        expected_version: int,
        next_req_status: str,
        audit_dict: dict[str, Any],
        now: str,
    ) -> None:
        qty = int(res["quantity"])
        self.client.transact_write_items(
            TransactItems=[
                {
                    "Update": {
                        "TableName": self.table_name,
                        "Key": {"PK": {"S": PK_RESERVATIONS}, "SK": {"S": f"RES#{res['reservationId']}"}},
                        "UpdateExpression": (
                            "SET #st = :del, deliveredAt = :now, updatedAt = :now "
                            "ADD version :one"
                        ),
                        "ConditionExpression": "(#st = :pu OR #st = :iss) AND version = :exp",
                        "ExpressionAttributeNames": {"#st": "status"},
                        "ExpressionAttributeValues": {
                            ":del": {"S": "DELIVERED"},
                            ":pu": {"S": "PICKED_UP"},
                            ":iss": {"S": "ISSUE_REPORTED"},
                            ":now": {"S": now},
                            ":one": {"N": "1"},
                            ":exp": {"N": str(expected_version)},
                        },
                    }
                },
                {
                    "Update": {
                        "TableName": self.table_name,
                        "Key": {"PK": {"S": PK_INVENTORY}, "SK": {"S": f"{res['pointId']}#{res['itemType']}"}},
                        "UpdateExpression": (
                            "SET updatedAt = :now "
                            "ADD totalUsable :negQty, reserved :negQty, version :one"
                        ),
                        "ConditionExpression": "reserved >= :posQty",
                        "ExpressionAttributeValues": {
                            ":now": {"S": now},
                            ":negQty": {"N": str(-qty)},
                            ":posQty": {"N": str(qty)},
                            ":one": {"N": "1"},
                        },
                    }
                },
                {
                    "Update": {
                        "TableName": self.table_name,
                        "Key": {"PK": {"S": PK_REQUESTS}, "SK": {"S": f"REQUEST#{res['requestId']}"}},
                        "UpdateExpression": (
                            "SET #st = :nst, updatedAt = :now "
                            "ADD fulfilled :posQty, reservedIncoming :negQty, version :one"
                        ),
                        "ConditionExpression": "reservedIncoming >= :posQty",
                        "ExpressionAttributeNames": {"#st": "status"},
                        "ExpressionAttributeValues": {
                            ":nst": {"S": next_req_status},
                            ":now": {"S": now},
                            ":negQty": {"N": str(-qty)},
                            ":posQty": {"N": str(qty)},
                            ":one": {"N": "1"},
                        },
                    }
                },
                {
                    "Put": {
                        "TableName": self.table_name,
                        "Item": _low_level_audit_item(audit_dict),
                    }
                },
            ]
        )

    def cancel_atomic(
        self,
        *,
        res: dict[str, Any],
        expected_version: int,
        reason: str,
        audit_dict: dict[str, Any],
        now: str,
    ) -> None:
        qty = int(res["quantity"])
        self.client.transact_write_items(
            TransactItems=[
                {
                    "Update": {
                        "TableName": self.table_name,
                        "Key": {"PK": {"S": PK_RESERVATIONS}, "SK": {"S": f"RES#{res['reservationId']}"}},
                        "UpdateExpression": (
                            "SET #st = :can, cancelReason = :rsn, cancelledAt = :now, updatedAt = :now "
                            "ADD version :one"
                        ),
                        "ConditionExpression": "(#st = :rsd OR #st = :iss) AND version = :exp",
                        "ExpressionAttributeNames": {"#st": "status"},
                        "ExpressionAttributeValues": {
                            ":can": {"S": "CANCELLED"},
                            ":rsd": {"S": "RESERVED"},
                            ":iss": {"S": "ISSUE_REPORTED"},
                            ":rsn": {"S": reason},
                            ":now": {"S": now},
                            ":one": {"N": "1"},
                            ":exp": {"N": str(expected_version)},
                        },
                    }
                },
                {
                    "Update": {
                        "TableName": self.table_name,
                        "Key": {"PK": {"S": PK_INVENTORY}, "SK": {"S": f"{res['pointId']}#{res['itemType']}"}},
                        "UpdateExpression": (
                            "SET updatedAt = :now "
                            "ADD available :posQty, reserved :negQty, version :one"
                        ),
                        "ConditionExpression": "reserved >= :posQty",
                        "ExpressionAttributeValues": {
                            ":now": {"S": now},
                            ":negQty": {"N": str(-qty)},
                            ":posQty": {"N": str(qty)},
                            ":one": {"N": "1"},
                        },
                    }
                },
                {
                    "Update": {
                        "TableName": self.table_name,
                        "Key": {"PK": {"S": PK_REQUESTS}, "SK": {"S": f"REQUEST#{res['requestId']}"}},
                        "UpdateExpression": (
                            "SET updatedAt = :now "
                            "ADD reservedIncoming :negQty, remainingUnallocated :posQty, version :one"
                        ),
                        "ConditionExpression": "reservedIncoming >= :posQty",
                        "ExpressionAttributeValues": {
                            ":now": {"S": now},
                            ":negQty": {"N": str(-qty)},
                            ":posQty": {"N": str(qty)},
                            ":one": {"N": "1"},
                        },
                    }
                },
                {
                    "Put": {
                        "TableName": self.table_name,
                        "Item": _low_level_audit_item(audit_dict),
                    }
                },
            ]
        )
