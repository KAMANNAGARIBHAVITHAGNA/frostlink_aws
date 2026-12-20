"""
AWS Lambda HTTP API (v2) entrypoint bridging API Gateway events to Django WSGI.
Reuses the initialized WSGI application across warm Lambda invocations.
No external adapter package required.
"""
import base64
import io
import json
import os
from typing import Any

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "frostlink.settings")
os.environ.setdefault("SQLITE_PATH", "/tmp/frostlink.sqlite3")

from django.core.management import call_command  # noqa: E402
from django.core.wsgi import get_wsgi_application  # noqa: E402
from django.db import connection  # noqa: E402

_WSGI_APP = get_wsgi_application()


def _bootstrap_db() -> None:
    """Ensure initial FrostLink dataset exists in DynamoDB (prod) or SQLite (local)."""
    ddb_table = os.environ.get("DYNAMODB_TABLE_NAME", "").strip()
    if ddb_table:
        from core.dynamodb_ops import get_ops_store

        get_ops_store(ddb_table).ensure_seeded()
    if os.environ.get("SQLITE_PATH") != "/tmp/frostlink.sqlite3":
        return
    tables = connection.introspection.table_names()
    if "core_collectionpoint" not in tables:
        call_command("migrate", verbosity=0, interactive=False)
    from core.models import CollectionPoint
    from core.seed import seed_demo_data

    if not CollectionPoint.objects.exists():
        seed_demo_data()


_bootstrap_db()


def _build_environ(event: dict[str, Any]) -> dict[str, Any]:
    http = event.get("requestContext", {}).get("http", {})
    method = http.get("method", "GET").upper()
    path = event.get("rawPath") or "/"
    query = event.get("rawQueryString") or ""
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}

    raw_body = event.get("body") or ""
    if event.get("isBase64Encoded"):
        body_bytes = base64.b64decode(raw_body)
    else:
        body_bytes = raw_body.encode("utf-8")

    host = headers.get("host", "lambda.local")
    if ":" in host:
        server_name, server_port = host.split(":", 1)
    else:
        server_name, server_port = host, "443"

    environ: dict[str, Any] = {
        "REQUEST_METHOD": method,
        "SCRIPT_NAME": "",
        "PATH_INFO": path,
        "QUERY_STRING": query,
        "CONTENT_TYPE": headers.get("content-type", ""),
        "CONTENT_LENGTH": str(len(body_bytes)),
        "SERVER_NAME": server_name,
        "SERVER_PORT": server_port,
        "SERVER_PROTOCOL": "HTTP/1.1",
        "wsgi.version": (1, 0),
        "wsgi.url_scheme": headers.get("x-forwarded-proto", "https"),
        "wsgi.input": io.BytesIO(body_bytes),
        "wsgi.errors": io.StringIO(),
        "wsgi.multithread": False,
        "wsgi.multiprocess": False,
        "wsgi.run_once": False,
    }

    for k, v in headers.items():
        if k in ("content-type", "content-length"):
            continue
        # Never trust client-supplied Cognito claim headers; only forward from API GW authorizer.
        if k.startswith("x-cognito-"):
            continue
        environ[f"HTTP_{k.upper().replace('-', '_')}"] = v

    # Forward verified JWT claims injected by API Gateway HTTP API CognitoAuthorizer.
    jwt_claims = (
        event.get("requestContext", {})
        .get("authorizer", {})
        .get("jwt", {})
        .get("claims", {})
    )
    if isinstance(jwt_claims, dict) and jwt_claims.get("sub"):
        environ["HTTP_X_COGNITO_SUB"] = str(jwt_claims["sub"])
        if jwt_claims.get("email"):
            environ["HTTP_X_COGNITO_EMAIL"] = str(jwt_claims["email"])
        if jwt_claims.get("name"):
            environ["HTTP_X_COGNITO_NAME"] = str(jwt_claims["name"])
        if jwt_claims.get("custom:role"):
            environ["HTTP_X_COGNITO_ROLE"] = str(jwt_claims["custom:role"])
        if jwt_claims.get("custom:scopeId"):
            environ["HTTP_X_COGNITO_SCOPE"] = str(jwt_claims["custom:scopeId"])

    return environ


def handler(event: dict[str, Any], context: Any = None) -> dict[str, Any]:
    status_holder: dict[str, Any] = {"code": 500, "headers": []}

    def start_response(status: str, response_headers: list[tuple[str, str]], exc_info=None):
        status_holder["code"] = int(status.split(" ", 1)[0])
        status_holder["headers"] = response_headers

    try:
        environ = _build_environ(event)
        body_iter = _WSGI_APP(environ, start_response)
        body_bytes = b"".join(body_iter)
        headers = {k: v for k, v in status_holder["headers"]}
        return {
            "statusCode": status_holder["code"],
            "headers": headers,
            "body": body_bytes.decode("utf-8"),
            "isBase64Encoded": False,
        }
    except Exception:
        return {
            "statusCode": 500,
            "headers": {"content-type": "application/json"},
            "body": json.dumps(
                {
                    "error": "INTERNAL_ERROR",
                    "message": "An unexpected error occurred while processing the request.",
                }
            ),
            "isBase64Encoded": False,
        }
