from django.urls import include, path

urlpatterns = [
    path("api/v1/", include("core.urls")),
    # Backwards-compatible unversioned alias during migration
    path("api/", include("core.urls")),
]
