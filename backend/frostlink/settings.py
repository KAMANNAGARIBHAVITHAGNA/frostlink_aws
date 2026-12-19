import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

_DEV_SECRET_FALLBACK = "frostlink-local-dev-only-change-in-production"
DEBUG = os.environ.get("DJANGO_DEBUG", "true").lower() == "true"
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", _DEV_SECRET_FALLBACK)
if not DEBUG and (not SECRET_KEY or SECRET_KEY == _DEV_SECRET_FALLBACK):
    raise RuntimeError("DJANGO_SECRET_KEY must be set to a strong secret when DJANGO_DEBUG=false.")
_default_hosts = "127.0.0.1,localhost,*" if DEBUG else "127.0.0.1,localhost"
ALLOWED_HOSTS = [
    h.strip() for h in os.environ.get("DJANGO_ALLOWED_HOSTS", _default_hosts).split(",") if h.strip()
]

INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "django.contrib.auth",
    "corsheaders",
    "core",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "core.middleware.SecurityHeadersMiddleware",
]

ROOT_URLCONF = "frostlink.urls"
WSGI_APPLICATION = "frostlink.wsgi.application"

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": os.environ.get("SQLITE_PATH", str(BASE_DIR / "db.sqlite3")),
        "OPTIONS": {"timeout": 30},
    }
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = False
USE_TZ = True

_allowed_origins_env = os.environ.get("ALLOWED_ORIGINS", "").strip()
if _allowed_origins_env:
    CORS_ALLOW_ALL_ORIGINS = False
    CORS_ALLOWED_ORIGINS = [o.strip() for o in _allowed_origins_env.split(",") if o.strip()]
else:
    CORS_ALLOW_ALL_ORIGINS = DEBUG
CORS_ALLOW_HEADERS = [
    "content-type",
    "authorization",
    "idempotency-key",
    "x-demo-actor",
    "x-correlation-id",
]
CORS_EXPOSE_HEADERS = [
    "x-correlation-id",
    "x-idempotency-replayed",
    "retry-after",
]

# FrostLink configuration
FROSTLINK_AUTH_MODE = os.environ.get("AUTH_MODE", "demo")  # "demo" | "cognito"
FROSTLINK_DISABLE_DEMO_RESET = os.environ.get("DISABLE_DEMO_RESET", "false").lower() == "true"
FROSTLINK_DYNAMODB_TABLE = os.environ.get("DYNAMODB_TABLE_NAME", "")
FROSTLINK_RATE_LIMIT_ENABLED = os.environ.get("RATE_LIMIT_ENABLED", "true").lower() == "true"
