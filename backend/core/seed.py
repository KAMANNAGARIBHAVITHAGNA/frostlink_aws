from django.contrib.auth.hashers import make_password
from django.db import transaction

from .account_services import default_notifications_for_role
from .models import (
    AuditEvent,
    CollectionPoint,
    IdempotencyRecord,
    InventoryItem,
    Reservation,
    Shelter,
    ShelterRequest,
    UserProfile,
)


def seed_demo_users() -> None:
    """Ensure the 4 clearly labelled demo role accounts exist (password: frostlink-demo)."""
    pw = make_password("frostlink-demo")
    demos = [
        {
            "user_id": "demo-coord-central",
            "email": "meera@frostlink.demo",
            "full_name": "Meera Nair (Demo)",
            "display_name": "Meera Nair",
            "phone": "+91 98000 00001",
            "role": "COLLECTION_COORDINATOR",
            "scope_id": "pt-central",
        },
        {
            "user_id": "demo-shelter-north",
            "email": "rohan@frostlink.demo",
            "full_name": "Rohan Verma (Demo)",
            "display_name": "Rohan Verma",
            "phone": "+91 98000 00002",
            "role": "SHELTER_COORDINATOR",
            "scope_id": "sh-north",
        },
        {
            "user_id": "demo-vol-asha",
            "email": "asha@frostlink.demo",
            "full_name": "Asha Patel (Demo)",
            "display_name": "Asha Patel",
            "phone": "+91 98000 00003",
            "role": "VOLUNTEER",
            "scope_id": "",
        },
        {
            "user_id": "demo-vol-kabir",
            "email": "kabir@frostlink.demo",
            "full_name": "Kabir Sen (Demo)",
            "display_name": "Kabir Sen",
            "phone": "+91 98000 00004",
            "role": "VOLUNTEER",
            "scope_id": "",
        },
        {
            "user_id": "demo-admin",
            "email": "admin@frostlink.demo",
            "full_name": "System Admin (Demo)",
            "display_name": "System Admin",
            "phone": "+91 98000 00000",
            "role": "ADMIN",
            "scope_id": "",
        },
    ]
    for d in demos:
        UserProfile.objects.get_or_create(
            user_id=d["user_id"],
            defaults={
                "email": d["email"],
                "email_verified": True,
                "password_hash": pw,
                "full_name": d["full_name"],
                "display_name": d["display_name"],
                "phone": d["phone"],
                "role": d["role"],
                "organisation": "FrostLink Relief Network (Demo)",
                "scope_id": d["scope_id"],
                "account_status": "ACTIVE",
                "auth_provider": "local-demo",
                "notification_prefs": default_notifications_for_role(d["role"]),
            },
        )


def seed_demo_data(preset: str = "standard") -> None:
    with transaction.atomic():
        seed_demo_users()
        AuditEvent.objects.all().delete()
        IdempotencyRecord.objects.all().delete()
        Reservation.objects.all().delete()
        ShelterRequest.objects.all().delete()
        InventoryItem.objects.all().delete()
        Shelter.objects.all().delete()
        CollectionPoint.objects.all().delete()

        if preset == "concurrency":
            pt = CollectionPoint.objects.create(
                point_id="pt-central",
                name="Central Hub (Demo)",
                address="14 Station Road, Sector 4",
                contact_label="Desk A · Demo",
            )
            sh = Shelter.objects.create(
                shelter_id="sh-north",
                name="Northgate Night Shelter (Demo)",
                address="82 Market Lane, Old Town",
                contact_label="Intake Lead · Demo",
            )
            InventoryItem.objects.create(
                point=pt,
                item_type="BLANKET",
                total_usable=10,
                available=10,
                reserved=0,
                damaged=2,
                condition_note="Clean wool blankets, bagged in pairs (2 damaged quarantined)",
                version=1,
            )
            ShelterRequest.objects.create(
                request_id="req-concurrency-01",
                shelter=sh,
                item_type="BLANKET",
                requested=20,
                fulfilled=0,
                reserved_incoming=0,
                remaining_unallocated=20,
                priority="CRITICAL",
                due_date="2026-12-20",
                status="OPEN",
                notes="Concurrency benchmark seed: 10 usable blankets available at Central Hub.",
                version=1,
            )
            return

        pt_central = CollectionPoint.objects.create(
            point_id="pt-central",
            name="Central Hub (Demo)",
            address="14 Station Road, Sector 4",
            contact_label="Desk A · Demo",
        )
        pt_east = CollectionPoint.objects.create(
            point_id="pt-east",
            name="Eastside Community Hall (Demo)",
            address="29 Riverfront Drive",
            contact_label="Store Room · Demo",
        )
        pt_south = CollectionPoint.objects.create(
            point_id="pt-south",
            name="South Library Annex (Demo)",
            address="5 Park Avenue, South Wing",
            contact_label="Volunteer Counter · Demo",
        )

        sh_north = Shelter.objects.create(
            shelter_id="sh-north",
            name="Northgate Night Shelter (Demo)",
            address="82 Market Lane, Old Town",
            contact_label="Intake Lead · Demo",
        )
        sh_harbor = Shelter.objects.create(
            shelter_id="sh-harbor",
            name="Harborview Family Refuge (Demo)",
            address="11 Dockyard Terrace",
            contact_label="Night Desk · Demo",
        )
        sh_civic = Shelter.objects.create(
            shelter_id="sh-civic",
            name="Civic Hall Winter Warmth (Demo)",
            address="3 Town Square",
            contact_label="Floor Manager · Demo",
        )

        InventoryItem.objects.bulk_create(
            [
                InventoryItem(
                    point=pt_central,
                    item_type="BLANKET",
                    total_usable=13,
                    available=10,
                    reserved=3,
                    damaged=2,
                    condition_note="Washed fleece & wool blankets; 2 torn quarantined",
                    version=2,
                ),
                InventoryItem(
                    point=pt_central,
                    item_type="JACKET",
                    total_usable=14,
                    available=14,
                    reserved=0,
                    damaged=1,
                    condition_note="Mixed adult L/XL insulated jackets",
                    version=1,
                ),
                InventoryItem(
                    point=pt_east,
                    item_type="BLANKET",
                    total_usable=18,
                    available=18,
                    reserved=0,
                    damaged=0,
                    condition_note="Sealed thermal blankets",
                    version=1,
                ),
                InventoryItem(
                    point=pt_east,
                    item_type="THERMAL_KIT",
                    total_usable=12,
                    available=12,
                    reserved=0,
                    damaged=0,
                    condition_note="Hat, gloves & neck warmer sets",
                    version=1,
                ),
                InventoryItem(
                    point=pt_south,
                    item_type="JACKET",
                    total_usable=9,
                    available=9,
                    reserved=0,
                    damaged=0,
                    condition_note="Kids & medium adult winter coats",
                    version=1,
                ),
                InventoryItem(
                    point=pt_south,
                    item_type="SOCKS_PACK",
                    total_usable=24,
                    available=24,
                    reserved=0,
                    damaged=0,
                    condition_note="New thermal wool socks (3-pair packs)",
                    version=1,
                ),
            ]
        )

        req_1 = ShelterRequest.objects.create(
            request_id="req-001",
            shelter=sh_north,
            item_type="BLANKET",
            requested=18,
            fulfilled=3,
            reserved_incoming=3,
            remaining_unallocated=12,
            priority="CRITICAL",
            due_date="2026-12-20",
            status="OPEN",
            notes="Overnight drop below 5°C; intake expects additional arrivals after 8 PM.",
            version=2,
        )
        ShelterRequest.objects.create(
            request_id="req-002",
            shelter=sh_harbor,
            item_type="JACKET",
            requested=12,
            fulfilled=2,
            reserved_incoming=0,
            remaining_unallocated=10,
            priority="HIGH",
            due_date="2026-12-21",
            status="OPEN",
            notes="Adult medium & large waterproof jackets preferred.",
            version=1,
        )
        ShelterRequest.objects.create(
            request_id="req-003",
            shelter=sh_civic,
            item_type="THERMAL_KIT",
            requested=10,
            fulfilled=0,
            reserved_incoming=0,
            remaining_unallocated=10,
            priority="HIGH",
            due_date="2026-12-21",
            status="OPEN",
            notes="Evening outreach distribution at Town Square.",
            version=1,
        )
        ShelterRequest.objects.create(
            request_id="req-004",
            shelter=sh_harbor,
            item_type="SOCKS_PACK",
            requested=15,
            fulfilled=0,
            reserved_incoming=0,
            remaining_unallocated=15,
            priority="NORMAL",
            due_date="2026-12-22",
            status="OPEN",
            notes="Standard restock for weekend.",
            version=1,
        )

        Reservation.objects.create(
            reservation_id="res-seed-101",
            reference_code="FR-000101",
            point=pt_central,
            shelter=sh_north,
            request=req_1,
            volunteer_id="demo-vol-asha",
            volunteer_name="Asha Patel (Demo)",
            item_type="BLANKET",
            quantity=3,
            status="RESERVED",
            version=1,
            notes="Demo seeded pickup awaiting volunteer arrival.",
        )

        AuditEvent.objects.bulk_create(
            [
                AuditEvent(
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
                ),
                AuditEvent(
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
                ),
            ]
        )
