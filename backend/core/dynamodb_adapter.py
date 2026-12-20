"""
AWS DynamoDB TransactWriteItems adapter (boto3) for production AWS deployment.
Uses single-table PK/SK schema matching docs/ARCHITECTURE.md.
"""
import math
import time
from typing import Any, Tuple

import boto3
from botocore.exceptions import ClientError

IDEMPOTENCY_TTL_SECONDS = 72 * 3600
RATE_BUCKET_TTL_SECONDS = 3600


class DynamoDbReservationAdapter:
    def __init__(self, table_name: str):
        self.table_name = table_name
        self.client = boto3.client("dynamodb")

    def reserve_atomic(
        self,
        *,
        point_id: str,
        shelter_id: str,
        request_id: str,
        item_type: str,
        quantity: int,
        actor_id: str,
        idempotency_key: str,
        request_hash: str,
        reservation_item: dict[str, Any],
        audit_item: dict[str, Any],
        now_iso: str,
    ) -> None:
        """Execute all 5 writes atomically via DynamoDB TransactWriteItems."""
        try:
            self.client.transact_write_items(
                TransactItems=[
                    {
                        "Update": {
                            "TableName": self.table_name,
                            "Key": {
                                "PK": {"S": f"POINT#{point_id}"},
                                "SK": {"S": f"STOCK#{item_type}"},
                            },
                            "UpdateExpression": (
                                "SET updatedAt = :now "
                                "ADD available :negQty, reserved :posQty, version :one"
                            ),
                            "ConditionExpression": "available >= :posQty",
                            "ExpressionAttributeValues": {
                                ":now": {"S": now_iso},
                                ":negQty": {"N": str(-quantity)},
                                ":posQty": {"N": str(quantity)},
                                ":one": {"N": "1"},
                            },
                        }
                    },
                    {
                        "Update": {
                            "TableName": self.table_name,
                            "Key": {
                                "PK": {"S": f"SHELTER#{shelter_id}"},
                                "SK": {"S": f"REQUEST#{request_id}"},
                            },
                            "UpdateExpression": (
                                "SET updatedAt = :now "
                                "ADD reservedIncoming :posQty, remainingUnallocated :negQty, version :one"
                            ),
                            "ConditionExpression": (
                                "#st = :open AND remainingUnallocated >= :posQty"
                            ),
                            "ExpressionAttributeNames": {"#st": "status"},
                            "ExpressionAttributeValues": {
                                ":open": {"S": "OPEN"},
                                ":now": {"S": now_iso},
                                ":negQty": {"N": str(-quantity)},
                                ":posQty": {"N": str(quantity)},
                                ":one": {"N": "1"},
                            },
                        }
                    },
                    {
                        "Put": {
                            "TableName": self.table_name,
                            "Item": reservation_item,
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
                                "createdAt": {"S": now_iso},
                                "expiresAt": {"N": str(int(time.time()) + IDEMPOTENCY_TTL_SECONDS)},
                            },
                            "ConditionExpression": "attribute_not_exists(PK)",
                        }
                    },
                    {
                        "Put": {
                            "TableName": self.table_name,
                            "Item": audit_item,
                        }
                    },
                ]
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "TransactionCanceledException":
                raise RuntimeError("RESERVATION_CONFLICT") from exc
            raise

    def check_and_increment_rate_limit(
        self,
        *,
        actor_id: str,
        category: str,
        limit: int,
        now_epoch: float | None = None,
    ) -> Tuple[bool, int]:
        """Atomically increment per-identity minute bucket with TTL; return (allowed, retry_after)."""
        now = now_epoch if now_epoch is not None else time.time()
        bucket = int(now // 60)
        retry_after = max(1, int(math.ceil((bucket + 1) * 60 - now)))
        expires_at = (bucket + 1) * 60 + RATE_BUCKET_TTL_SECONDS

        try:
            self.client.update_item(
                TableName=self.table_name,
                Key={
                    "PK": {"S": f"RATE#{actor_id}#{category}"},
                    "SK": {"S": str(bucket)},
                },
                UpdateExpression="SET expiresAt = :ttl ADD #cnt :one",
                ConditionExpression="attribute_not_exists(#cnt) OR #cnt < :limit",
                ExpressionAttributeNames={"#cnt": "count"},
                ExpressionAttributeValues={
                    ":ttl": {"N": str(expires_at)},
                    ":one": {"N": "1"},
                    ":limit": {"N": str(limit)},
                },
            )
            return True, 0
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                return False, retry_after
            raise


_USER_STORE_CACHE: dict[str, "DynamoDbUserStore"] = {}


def get_user_store(table_name: str) -> "DynamoDbUserStore":
    store = _USER_STORE_CACHE.get(table_name)
    if store is None:
        store = DynamoDbUserStore(table_name)
        _USER_STORE_CACHE[table_name] = store
    return store


class DynamoDbUserStore:
    """Shared cross-container UserProfile store in DynamoDB (PK=USER#<id>, SK=PROFILE).
    Uses PK=INDEX#USERS for Scan-free Query listing and PK=GRANT#EMAIL for pre-authorized role grants.
    """

    def __init__(self, table_name: str):
        self.table_name = table_name
        self.table = boto3.resource("dynamodb").Table(table_name)

    def _sync_index(self, item: dict[str, Any]) -> None:
        self.table.put_item(
            Item={
                "PK": "INDEX#USERS",
                "SK": f"USER#{item['userId']}",
                "userId": item["userId"],
                "email": item.get("email", ""),
                "emailVerified": bool(item.get("emailVerified", False)),
                "fullName": item.get("fullName", ""),
                "displayName": item.get("displayName", ""),
                "phone": item.get("phone", ""),
                "role": item.get("role", "VOLUNTEER"),
                "organisation": item.get("organisation", "FrostLink Relief Network"),
                "scopeId": item.get("scopeId", ""),
                "accountStatus": item.get("accountStatus", "ACTIVE"),
                "authProvider": item.get("authProvider", "cognito"),
                "notificationPrefs": item.get("notificationPrefs", {}),
                "createdAt": item.get("createdAt", ""),
                "updatedAt": item.get("updatedAt", ""),
            }
        )

    def get_profile(self, user_id: str) -> dict[str, Any] | None:
        resp = self.table.get_item(
            Key={"PK": f"USER#{user_id}", "SK": "PROFILE"},
            ConsistentRead=True,
        )
        return resp.get("Item")

    def list_profiles(self) -> list[dict[str, Any]]:
        from boto3.dynamodb.conditions import Key

        resp = self.table.query(
            KeyConditionExpression=Key("PK").eq("INDEX#USERS"),
            ConsistentRead=True,
        )
        return resp.get("Items", [])

    def put_email_grant(
        self,
        *,
        email: str,
        role: str,
        scope_id: str,
        granted_by: str,
        now_iso: str,
    ) -> dict[str, Any]:
        clean = email.strip().lower()
        item = {
            "PK": "GRANT#EMAIL",
            "SK": clean,
            "email": clean,
            "role": role,
            "scopeId": scope_id,
            "grantedBy": granted_by,
            "updatedAt": now_iso,
        }
        self.table.put_item(Item=item)
        return item

    def get_email_grant(self, email: str) -> dict[str, Any] | None:
        clean = email.strip().lower()
        if not clean:
            return None
        resp = self.table.get_item(
            Key={"PK": "GRANT#EMAIL", "SK": clean},
            ConsistentRead=True,
        )
        return resp.get("Item")

    def put_profile_if_absent(self, item: dict[str, Any]) -> dict[str, Any]:
        payload = {
            "PK": f"USER#{item['userId']}",
            "SK": "PROFILE",
            **item,
        }
        try:
            self.table.put_item(
                Item=payload,
                ConditionExpression="attribute_not_exists(PK)",
            )
            self._sync_index(payload)
            return payload
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                existing = self.get_profile(item["userId"])
                if existing:
                    return existing
            raise

    def complete_onboarding(
        self,
        *,
        user_id: str,
        role: str,
        scope_id: str,
        notification_prefs: dict[str, bool],
        now_iso: str,
    ) -> dict[str, Any]:
        try:
            resp = self.table.update_item(
                Key={"PK": f"USER#{user_id}", "SK": "PROFILE"},
                UpdateExpression=(
                    "SET #r = :role, scopeId = :scope, notificationPrefs = :prefs, "
                    "onboardedAt = :now, updatedAt = :now"
                ),
                ConditionExpression="attribute_not_exists(onboardedAt)",
                ExpressionAttributeNames={"#r": "role"},
                ExpressionAttributeValues={
                    ":role": role,
                    ":scope": scope_id,
                    ":prefs": notification_prefs,
                    ":now": now_iso,
                },
                ReturnValues="ALL_NEW",
            )
            attrs = resp["Attributes"]
            self._sync_index(attrs)
            return attrs
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                raise RuntimeError("ALREADY_ONBOARDED") from exc
            raise

    def update_fields(
        self,
        *,
        user_id: str,
        fields: dict[str, Any],
        now_iso: str,
    ) -> dict[str, Any]:
        expr_parts = ["updatedAt = :now"]
        names: dict[str, str] = {}
        values: dict[str, Any] = {":now": now_iso}
        for idx, (key, val) in enumerate(fields.items()):
            nk = f"#k{idx}"
            vk = f":v{idx}"
            names[nk] = key
            values[vk] = val
            expr_parts.append(f"{nk} = {vk}")
        resp = self.table.update_item(
            Key={"PK": f"USER#{user_id}", "SK": "PROFILE"},
            UpdateExpression="SET " + ", ".join(expr_parts),
            ExpressionAttributeNames=names,
            ExpressionAttributeValues=values,
            ReturnValues="ALL_NEW",
        )
        attrs = resp["Attributes"]
        self._sync_index(attrs)
        return attrs
