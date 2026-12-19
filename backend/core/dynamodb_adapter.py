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
