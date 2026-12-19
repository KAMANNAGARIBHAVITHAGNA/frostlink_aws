from concurrent.futures import ThreadPoolExecutor
from django.db import connections
from django.test import TestCase, TransactionTestCase

from .auth import DEMO_ACTORS, Actor, AppError
from .models import AuditEvent, InventoryItem, Reservation, ShelterRequest
from .rate_limit import check_rate_limit, reset_rate_limits
from .seed import seed_demo_data
from .services import (
    cancel_reservation,
    create_shelter_request,
    get_reservation_detail,
    mark_delivered,
    mark_picked_up,
    record_stock_movement,
    reserve_stock,
    update_shelter_request,
)
from .account_services import (
    admin_list_users,
    admin_update_user,
    login_user,
    signup_user,
    update_own_notifications,
    update_own_profile,
)


class FrostLinkDomainTests(TestCase):
    def setUp(self):
        seed_demo_data("standard")

    def test_rejects_invalid_quantities(self):
        with self.assertRaises(AppError) as ctx:
            record_stock_movement(
                DEMO_ACTORS["coord-central"],
                "pt-central",
                {"itemType": "BLANKET", "movementType": "DONATION_ADDED", "quantity": 0},
                "corr_1",
            )
        self.assertEqual(ctx.exception.status_code, 400)

    def test_enforces_rbac_server_side(self):
        with self.assertRaises(AppError) as ctx:
            record_stock_movement(
                DEMO_ACTORS["vol-asha"],
                "pt-central",
                {"itemType": "BLANKET", "movementType": "DONATION_ADDED", "quantity": 5},
                "corr_rbac_1",
            )
        self.assertEqual(ctx.exception.status_code, 403)

        with self.assertRaises(AppError) as ctx2:
            create_shelter_request(
                DEMO_ACTORS["vol-asha"],
                {
                    "shelterId": "sh-north",
                    "itemType": "BLANKET",
                    "requested": 5,
                    "priority": "HIGH",
                    "dueDate": "2026-12-20",
                },
                "corr_rbac_2",
            )
        self.assertEqual(ctx2.exception.status_code, 403)

    def test_quarantine_maintains_inventory_invariant(self):
        inv = record_stock_movement(
            DEMO_ACTORS["coord-central"],
            "pt-central",
            {"itemType": "BLANKET", "movementType": "QUARANTINE", "quantity": 2},
            "corr_quar",
        )
        self.assertEqual(inv["available"], 8)
        self.assertEqual(inv["reserved"], 3)
        self.assertEqual(inv["totalUsable"], 11)
        self.assertEqual(inv["damaged"], 4)

    def test_idempotency_replay_and_payload_mismatch(self):
        first, replayed1 = reserve_stock(
            DEMO_ACTORS["vol-kabir"],
            {"pointId": "pt-central", "requestId": "req-001", "quantity": 4},
            "idem-key-1",
            "corr_1",
        )
        self.assertFalse(replayed1)

        second, replayed2 = reserve_stock(
            DEMO_ACTORS["vol-kabir"],
            {"pointId": "pt-central", "requestId": "req-001", "quantity": 4},
            "idem-key-1",
            "corr_2",
        )
        self.assertTrue(replayed2)
        self.assertEqual(first["reservationId"], second["reservationId"])

        blankets = InventoryItem.objects.get(point_id="pt-central", item_type="BLANKET")
        self.assertEqual(blankets.available, 6)

        with self.assertRaises(AppError) as ctx:
            reserve_stock(
                DEMO_ACTORS["vol-kabir"],
                {"pointId": "pt-central", "requestId": "req-001", "quantity": 2},
                "idem-key-1",
                "corr_3",
            )
        self.assertEqual(ctx.exception.status_code, 409)
        self.assertEqual(ctx.exception.code, "IDEMPOTENCY_KEY_REUSED")

    def test_lifecycle_and_forbid_skip_pickup(self):
        res, _ = reserve_stock(
            DEMO_ACTORS["vol-kabir"],
            {"pointId": "pt-central", "requestId": "req-001", "quantity": 2},
            "idem-life",
            "corr_life_1",
        )
        with self.assertRaises(AppError) as ctx:
            mark_delivered(
                DEMO_ACTORS["vol-kabir"],
                res["reservationId"],
                {"expectedVersion": res["version"]},
                "corr_bad",
            )
        self.assertEqual(ctx.exception.code, "INVALID_STATE_TRANSITION")

        picked = mark_picked_up(
            DEMO_ACTORS["vol-kabir"],
            res["reservationId"],
            {"expectedVersion": res["version"]},
            "corr_life_2",
        )
        delivered = mark_delivered(
            DEMO_ACTORS["vol-kabir"],
            res["reservationId"],
            {"expectedVersion": picked["version"]},
            "corr_life_3",
        )
        self.assertEqual(delivered["status"], "DELIVERED")
        self.assertEqual(AuditEvent.objects.filter(target_entity_id=res["reservationId"]).count(), 3)

    def test_single_release_cancellation(self):
        res, _ = reserve_stock(
            DEMO_ACTORS["vol-kabir"],
            {"pointId": "pt-central", "requestId": "req-001", "quantity": 3},
            "idem-cancel",
            "corr_c1",
        )
        cancelled = cancel_reservation(
            DEMO_ACTORS["vol-kabir"],
            res["reservationId"],
            {"expectedVersion": res["version"]},
            "corr_c2",
        )
        self.assertEqual(cancelled["status"], "CANCELLED")

        with self.assertRaises(AppError) as ctx:
            cancel_reservation(
                DEMO_ACTORS["vol-kabir"],
                res["reservationId"],
                {"expectedVersion": res["version"]},
                "corr_c3",
            )
        self.assertEqual(ctx.exception.status_code, 409)

        blankets = InventoryItem.objects.get(point_id="pt-central", item_type="BLANKET")
        self.assertEqual(blankets.available, 10)
        self.assertEqual(blankets.reserved, 3)


class FrostLinkConcurrencyTests(TransactionTestCase):
    def test_50_concurrent_claims_never_oversell(self):
        for round_num in range(1, 4):
            seed_demo_data("concurrency")

            def attempt(idx: int) -> int:
                try:
                    actor = Actor(
                        user_id=f"demo-vol-r{round_num}-{idx}",
                        display_name=f"Vol {idx}",
                        role="VOLUNTEER",
                    )
                    reserve_stock(
                        actor,
                        {
                            "pointId": "pt-central",
                            "requestId": "req-concurrency-01",
                            "quantity": 1,
                        },
                        f"round-{round_num}-req-{idx}",
                        f"corr-{round_num}-{idx}",
                    )
                    return 201
                except AppError as exc:
                    return exc.status_code
                finally:
                    connections.close_all()

            with ThreadPoolExecutor(max_workers=25) as pool:
                statuses = list(pool.map(attempt, range(50)))

            self.assertEqual(statuses.count(201), 10)
            self.assertEqual(statuses.count(409), 40)

            blankets = InventoryItem.objects.get(point_id="pt-central", item_type="BLANKET")
            self.assertEqual(blankets.available, 0)
            self.assertEqual(blankets.reserved, 10)
            self.assertEqual(blankets.total_usable, 10)
            self.assertEqual(Reservation.objects.count(), 10)

            req = ShelterRequest.objects.get(request_id="req-concurrency-01")
            self.assertEqual(req.reserved_incoming, 10)
            self.assertEqual(req.remaining_unallocated, 10)

    def test_10_concurrent_duplicate_retries_create_one_reservation(self):
        seed_demo_data("concurrency")

        def attempt(_: int):
            try:
                res, replayed = reserve_stock(
                    DEMO_ACTORS["vol-kabir"],
                    {
                        "pointId": "pt-central",
                        "requestId": "req-concurrency-01",
                        "quantity": 3,
                    },
                    "same-retry-burst-key",
                    "corr-burst",
                )
                return (res["reservationId"], replayed)
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=10) as pool:
            results = list(pool.map(attempt, range(10)))

        unique_ids = {r[0] for r in results}
        created_count = sum(1 for r in results if not r[1])
        replayed_count = sum(1 for r in results if r[1])

        self.assertEqual(len(unique_ids), 1)
        self.assertEqual(created_count, 1)
        self.assertEqual(replayed_count, 9)

        blankets = InventoryItem.objects.get(point_id="pt-central", item_type="BLANKET")
        self.assertEqual(blankets.available, 7)
        self.assertEqual(blankets.reserved, 3)


class FrostLinkRbacAccountTests(TestCase):
    def setUp(self):
        seed_demo_data("standard")

    def test_self_signup_blocks_admin_role(self):
        with self.assertRaises(AppError) as ctx:
            signup_user(
                {
                    "email": "attacker@example.com",
                    "password": "StrongPassword!123",
                    "fullName": "Bad Actor",
                    "role": "ADMIN",
                },
                "corr_sec_1",
            )
        self.assertEqual(ctx.exception.status_code, 403)

    def test_self_signup_rejects_weak_password(self):
        with self.assertRaises(AppError) as ctx:
            signup_user(
                {
                    "email": "weak@example.com",
                    "password": "password123",
                    "fullName": "Weak User",
                    "role": "VOLUNTEER",
                },
                "corr_sec_weak",
            )
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertEqual(ctx.exception.code, "WEAK_PASSWORD")

    def test_user_cannot_elevate_own_role_or_scope(self):
        token, user = signup_user(
            {
                "email": "vol-new@example.com",
                "password": "StrongPassword!123",
                "fullName": "Priya Rao",
                "role": "VOLUNTEER",
            },
            "corr_sec_2",
        )
        self.assertTrue(token.startswith("fl_"))
        actor = Actor(user_id=user["userId"], display_name=user["displayName"], role="VOLUNTEER")

        with self.assertRaises(AppError) as ctx:
            update_own_profile(actor, {"role": "ADMIN"}, "corr_sec_3")
        self.assertEqual(ctx.exception.status_code, 403)

        # Permitted personal update succeeds
        updated = update_own_profile(
            actor, {"displayName": "Priya R.", "phone": "+91 98765 43210"}, "corr_sec_4"
        )
        self.assertEqual(updated["displayName"], "Priya R.")
        self.assertEqual(updated["phone"], "+91 98765 43210")

        # Notification prefs persist
        notif = update_own_notifications(actor, {"pickupReminders": False}, "corr_sec_5")
        self.assertFalse(notif["notificationPrefs"]["pickupReminders"])

    def test_non_admin_blocked_from_admin_user_management(self):
        for key in ("vol-asha", "coord-central", "shelter-north"):
            with self.assertRaises(AppError) as ctx:
                admin_list_users(DEMO_ACTORS[key])
            self.assertEqual(ctx.exception.status_code, 403)

    def test_admin_can_manage_roles_and_deactivate_but_not_self_demote(self):
        admin = DEMO_ACTORS["admin"]
        users = admin_list_users(admin)
        self.assertGreaterEqual(len(users), 5)

        # Admin cannot change own role
        with self.assertRaises(AppError) as ctx:
            admin_update_user(admin, admin.user_id, {"role": "VOLUNTEER"}, "corr_adm_1")
        self.assertEqual(ctx.exception.status_code, 403)

        # Admin updates another user role & scope
        updated = admin_update_user(
            admin,
            "demo-vol-kabir",
            {"role": "COLLECTION_COORDINATOR", "scopeId": "pt-east"},
            "corr_adm_2",
        )
        self.assertEqual(updated["role"], "COLLECTION_COORDINATOR")
        self.assertEqual(updated["scopeId"], "pt-east")

    def test_login_succeeds_for_demo_user_and_rejects_wrong_password(self):
        token, user = login_user(
            {"email": "asha@frostlink.demo", "password": "frostlink-demo"}, "corr_log_1"
        )
        self.assertTrue(token.startswith("fl_"))
        self.assertEqual(user["role"], "VOLUNTEER")

        with self.assertRaises(AppError) as ctx:
            login_user({"email": "asha@frostlink.demo", "password": "wrong-password"}, "corr_log_2")
        self.assertEqual(ctx.exception.status_code, 401)


class FrostLinkRateLimitTests(TestCase):
    def setUp(self):
        seed_demo_data("standard")
        reset_rate_limits()

    def tearDown(self):
        reset_rate_limits()

    def test_reservation_limit_blocks_6th_request_per_identity(self):
        for _ in range(5):
            check_rate_limit("demo-vol-asha", "reservation_create")

        with self.assertRaises(AppError) as ctx:
            check_rate_limit("demo-vol-asha", "reservation_create")
        self.assertEqual(ctx.exception.status_code, 429)
        self.assertEqual(ctx.exception.code, "RATE_LIMITED")
        self.assertIsNotNone(ctx.exception.retry_after)
        self.assertGreaterEqual(ctx.exception.retry_after, 1)

        # Separate identity is unaffected
        check_rate_limit("demo-vol-kabir", "reservation_create")

    def test_http_429_includes_retry_after_header(self):
        for _ in range(5):
            check_rate_limit("demo-vol-asha", "reservation_create")

        res = self.client.post(
            "/api/reservations",
            data='{"pointId":"pt-central","requestId":"req-001","quantity":1}',
            content_type="application/json",
            HTTP_X_DEMO_ACTOR="vol-asha",
            HTTP_IDEMPOTENCY_KEY="rate-test-6th",
        )
        self.assertEqual(res.status_code, 429)
        self.assertIn("Retry-After", res.headers)
        self.assertEqual(res.json()["error"], "RATE_LIMITED")

    def test_profile_and_admin_limits_enforced(self):
        for _ in range(10):
            check_rate_limit("demo-vol-asha", "profile_update")
        with self.assertRaises(AppError) as ctx:
            check_rate_limit("demo-vol-asha", "profile_update")
        self.assertEqual(ctx.exception.status_code, 429)

        for _ in range(20):
            check_rate_limit("demo-admin", "admin")
        with self.assertRaises(AppError) as ctx2:
            check_rate_limit("demo-admin", "admin")
        self.assertEqual(ctx2.exception.status_code, 429)


class FrostLinkDetailAndSafetyTests(TestCase):
    def setUp(self):
        seed_demo_data("standard")
        reset_rate_limits()

    def test_reservation_detail_rbac_and_timeline(self):
        created, _ = reserve_stock(
            DEMO_ACTORS["vol-kabir"],
            {"pointId": "pt-central", "requestId": "req-001", "quantity": 2},
            "idem-detail-1",
            "corr_det_1",
        )
        # Owner can read detail and receives audit events
        detail = get_reservation_detail(DEMO_ACTORS["vol-kabir"], created["reservationId"])
        self.assertEqual(detail["reservation"]["referenceCode"], created["referenceCode"])
        self.assertGreaterEqual(len(detail["events"]), 1)

        # Different volunteer is blocked (403)
        with self.assertRaises(AppError) as ctx:
            get_reservation_detail(DEMO_ACTORS["vol-asha"], created["reservationId"])
        self.assertEqual(ctx.exception.status_code, 403)

        # HTTP endpoint works for owner
        res = self.client.get(
            f"/api/reservations/{created['reservationId']}",
            HTTP_X_DEMO_ACTOR="vol-kabir",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["reservation"]["reservationId"], created["reservationId"])

    def test_demand_reduction_flags_active_reservations_for_review(self):
        created, _ = reserve_stock(
            DEMO_ACTORS["vol-kabir"],
            {"pointId": "pt-central", "requestId": "req-001", "quantity": 2},
            "idem-flag-1",
            "corr_flag_1",
        )
        req = ShelterRequest.objects.get(request_id="req-001")
        updated = update_shelter_request(
            DEMO_ACTORS["shelter-north"],
            "req-001",
            {"expectedVersion": req.version, "requested": req.requested - 1},
            "corr_flag_2",
        )
        self.assertTrue(updated["reassignmentReviewRequired"])
        self.assertIn(created["reservationId"], updated["affectedReservationIds"])

    def test_lambda_handler_strips_spoofed_cognito_headers(self):
        import lambda_handler

        env = lambda_handler._build_environ(
            {
                "rawPath": "/api/me",
                "rawQueryString": "",
                "headers": {
                    "x-cognito-sub": "spoofed-sub",
                    "x-cognito-role": "ADMIN",
                },
                "requestContext": {
                    "http": {"method": "GET"},
                    "authorizer": {
                        "jwt": {
                            "claims": {
                                "sub": "real-sub-123",
                                "email": "real@example.com",
                                "custom:role": "VOLUNTEER",
                            }
                        }
                    },
                },
            }
        )
        self.assertEqual(env["HTTP_X_COGNITO_SUB"], "real-sub-123")
        self.assertEqual(env["HTTP_X_COGNITO_ROLE"], "VOLUNTEER")

    def test_v1_api_versioning_and_security_headers(self):
        v1 = self.client.get("/api/v1/health")
        self.assertEqual(v1.status_code, 200)
        self.assertEqual(v1.headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(v1.headers.get("X-Frame-Options"), "DENY")
        self.assertEqual(v1.headers.get("Referrer-Policy"), "strict-origin-when-cross-origin")
        self.assertEqual(v1.headers.get("Cache-Control"), "no-store")

        # Backwards-compatible alias still works
        legacy = self.client.get("/api/health")
        self.assertEqual(legacy.status_code, 200)

    def test_auth_login_rate_limited_after_10_attempts(self):
        for _ in range(10):
            res = self.client.post(
                "/api/v1/auth/login",
                data='{"email":"asha@frostlink.demo","password":"wrong"}',
                content_type="application/json",
            )
            self.assertEqual(res.status_code, 401)
        blocked = self.client.post(
            "/api/v1/auth/login",
            data='{"email":"asha@frostlink.demo","password":"wrong"}',
            content_type="application/json",
        )
        self.assertEqual(blocked.status_code, 429)
        self.assertIn("Retry-After", blocked.headers)
