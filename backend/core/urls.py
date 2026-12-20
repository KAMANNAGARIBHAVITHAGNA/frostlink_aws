from django.urls import path

from . import views

urlpatterns = [
    path("health", views.health),
    path("auth/signup", views.auth_signup),
    path("auth/login", views.auth_login),
    path("auth/logout", views.auth_logout),
    path("demo/actors", views.demo_actors),
    path("demo/reset", views.demo_reset),
    path("me", views.me),
    path("me/onboarding", views.me_onboarding),
    path("me/profile", views.me_profile),
    path("me/notifications", views.me_notifications),
    path("admin/users", views.admin_users),
    path("admin/users/<str:user_id>", views.admin_user_detail),
    path("overview", views.overview),
    path("points", views.points),
    path("points/<str:point_id>/inventory", views.point_inventory),
    path("points/<str:point_id>/stock-movements", views.stock_movements),
    path("inventory", views.inventory_list),
    path("shelters", views.shelters),
    path("shelter-requests", views.shelter_requests),
    path("shelter-requests/<str:request_id>", views.shelter_request_detail),
    path("reservations", views.reservations),
    path("reservations/<str:reservation_id>", views.reservation_detail),
    path("me/reservations", views.my_reservations),
    path("reservations/<str:reservation_id>/pickup", views.reservation_pickup),
    path("reservations/<str:reservation_id>/delivery", views.reservation_delivery),
    path("reservations/<str:reservation_id>/issue", views.reservation_issue),
    path("reservations/<str:reservation_id>/cancel", views.reservation_cancel),
    path("audit", views.audit_events),
]
