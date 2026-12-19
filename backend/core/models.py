from django.db import models


ITEM_TYPES = [
    ("BLANKET", "Winter Blankets"),
    ("JACKET", "Insulated Jackets"),
    ("THERMAL_KIT", "Thermal Kits"),
    ("SOCKS_PACK", "Wool Socks Packs"),
]

PRIORITIES = [
    ("NORMAL", "Normal"),
    ("HIGH", "High"),
    ("CRITICAL", "Critical"),
]

REQUEST_STATUSES = [
    ("OPEN", "Open"),
    ("FULFILLED", "Fulfilled"),
    ("CLOSED", "Closed"),
]

RESERVATION_STATUSES = [
    ("RESERVED", "Reserved"),
    ("PICKED_UP", "Picked up"),
    ("DELIVERED", "Delivered"),
    ("CANCELLED", "Cancelled"),
    ("ISSUE_REPORTED", "Issue reported"),
]


class CollectionPoint(models.Model):
    point_id = models.CharField(max_length=64, primary_key=True)
    name = models.CharField(max_length=120)
    address = models.CharField(max_length=200)
    contact_label = models.CharField(max_length=80, default="Coordinator Desk")
    status = models.CharField(max_length=16, default="ACTIVE")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def to_dict(self) -> dict:
        return {
            "pointId": self.point_id,
            "name": self.name,
            "address": self.address,
            "contactLabel": self.contact_label,
            "status": self.status,
            "createdAt": self.created_at.isoformat(),
            "updatedAt": self.updated_at.isoformat(),
        }


class InventoryItem(models.Model):
    point = models.ForeignKey(CollectionPoint, on_delete=models.CASCADE, related_name="inventory")
    item_type = models.CharField(max_length=32, choices=ITEM_TYPES)
    total_usable = models.IntegerField(default=0)
    available = models.IntegerField(default=0)
    reserved = models.IntegerField(default=0)
    damaged = models.IntegerField(default=0)
    condition_note = models.CharField(max_length=200, default="Checked & usable")
    version = models.IntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["point", "item_type"], name="uniq_point_item"),
            models.CheckConstraint(condition=models.Q(available__gte=0), name="inv_available_nonneg"),
            models.CheckConstraint(condition=models.Q(reserved__gte=0), name="inv_reserved_nonneg"),
            models.CheckConstraint(
                condition=models.Q(total_usable=models.F("available") + models.F("reserved")),
                name="inv_invariant_sum",
            ),
        ]

    def to_dict(self) -> dict:
        return {
            "pointId": self.point_id,
            "pointName": self.point.name,
            "itemType": self.item_type,
            "totalUsable": self.total_usable,
            "available": self.available,
            "reserved": self.reserved,
            "damaged": self.damaged,
            "conditionNote": self.condition_note,
            "version": self.version,
            "updatedAt": self.updated_at.isoformat(),
        }


class Shelter(models.Model):
    shelter_id = models.CharField(max_length=64, primary_key=True)
    name = models.CharField(max_length=120)
    address = models.CharField(max_length=200)
    contact_label = models.CharField(max_length=80, default="Intake Lead")
    status = models.CharField(max_length=16, default="ACTIVE")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def to_dict(self) -> dict:
        return {
            "shelterId": self.shelter_id,
            "name": self.name,
            "address": self.address,
            "contactLabel": self.contact_label,
            "status": self.status,
            "createdAt": self.created_at.isoformat(),
            "updatedAt": self.updated_at.isoformat(),
        }


class ShelterRequest(models.Model):
    request_id = models.CharField(max_length=64, primary_key=True)
    shelter = models.ForeignKey(Shelter, on_delete=models.CASCADE, related_name="requests")
    item_type = models.CharField(max_length=32, choices=ITEM_TYPES)
    requested = models.IntegerField()
    fulfilled = models.IntegerField(default=0)
    reserved_incoming = models.IntegerField(default=0)
    remaining_unallocated = models.IntegerField()
    priority = models.CharField(max_length=16, choices=PRIORITIES, default="HIGH")
    due_date = models.CharField(max_length=32)
    status = models.CharField(max_length=16, choices=REQUEST_STATUSES, default="OPEN")
    notes = models.CharField(max_length=300, blank=True, default="")
    version = models.IntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(remaining_unallocated__gte=0),
                name="req_remaining_nonneg",
            ),
            models.CheckConstraint(
                condition=models.Q(reserved_incoming__gte=0),
                name="req_reserved_nonneg",
            ),
        ]

    def to_dict(self) -> dict:
        return {
            "requestId": self.request_id,
            "shelterId": self.shelter_id,
            "shelterName": self.shelter.name,
            "itemType": self.item_type,
            "requested": self.requested,
            "fulfilled": self.fulfilled,
            "reservedIncoming": self.reserved_incoming,
            "remainingUnallocated": self.remaining_unallocated,
            "priority": self.priority,
            "dueDate": self.due_date,
            "status": self.status,
            "notes": self.notes,
            "version": self.version,
            "createdAt": self.created_at.isoformat(),
            "updatedAt": self.updated_at.isoformat(),
        }


class Reservation(models.Model):
    reservation_id = models.CharField(max_length=64, primary_key=True)
    reference_code = models.CharField(max_length=32, unique=True)
    point = models.ForeignKey(CollectionPoint, on_delete=models.PROTECT)
    shelter = models.ForeignKey(Shelter, on_delete=models.PROTECT)
    request = models.ForeignKey(ShelterRequest, on_delete=models.PROTECT)
    volunteer_id = models.CharField(max_length=64)
    volunteer_name = models.CharField(max_length=120)
    item_type = models.CharField(max_length=32, choices=ITEM_TYPES)
    quantity = models.IntegerField()
    status = models.CharField(max_length=24, choices=RESERVATION_STATUSES, default="RESERVED")
    version = models.IntegerField(default=1)
    notes = models.CharField(max_length=240, blank=True, default="")
    issue_reason = models.CharField(max_length=240, blank=True, default="")
    cancel_reason = models.CharField(max_length=240, blank=True, default="")
    picked_up_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def to_dict(self) -> dict:
        data = {
            "reservationId": self.reservation_id,
            "referenceCode": self.reference_code,
            "pointId": self.point_id,
            "pointName": self.point.name,
            "shelterId": self.shelter_id,
            "shelterName": self.shelter.name,
            "requestId": self.request_id,
            "volunteerId": self.volunteer_id,
            "volunteerName": self.volunteer_name,
            "itemType": self.item_type,
            "quantity": self.quantity,
            "status": self.status,
            "version": self.version,
            "notes": self.notes,
            "createdAt": self.created_at.isoformat(),
            "updatedAt": self.updated_at.isoformat(),
        }
        if self.issue_reason:
            data["issueReason"] = self.issue_reason
        if self.cancel_reason:
            data["cancelReason"] = self.cancel_reason
        if self.picked_up_at:
            data["pickedUpAt"] = self.picked_up_at.isoformat()
        if self.delivered_at:
            data["deliveredAt"] = self.delivered_at.isoformat()
        if self.cancelled_at:
            data["cancelledAt"] = self.cancelled_at.isoformat()
        return data


class IdempotencyRecord(models.Model):
    actor_id = models.CharField(max_length=64)
    idempotency_key = models.CharField(max_length=128)
    request_hash = models.CharField(max_length=64)
    reservation_id = models.CharField(max_length=64)
    response_status = models.IntegerField(default=201)
    response_body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["actor_id", "idempotency_key"],
                name="uniq_actor_idemp_key",
            )
        ]


class AuditEvent(models.Model):
    event_id = models.CharField(max_length=64, primary_key=True)
    target_entity_type = models.CharField(max_length=32)
    target_entity_id = models.CharField(max_length=128)
    action = models.CharField(max_length=64)
    actor_id = models.CharField(max_length=64)
    actor_name = models.CharField(max_length=120)
    actor_role = models.CharField(max_length=32)
    timestamp = models.DateTimeField(auto_now_add=True)
    previous_state = models.CharField(max_length=128, blank=True, default="")
    new_state = models.CharField(max_length=128, blank=True, default="")
    previous_version = models.IntegerField(null=True, blank=True)
    new_version = models.IntegerField(null=True, blank=True)
    quantity_delta = models.IntegerField(null=True, blank=True)
    correlation_id = models.CharField(max_length=64)
    reason = models.CharField(max_length=300, blank=True, default="")

    def to_dict(self) -> dict:
        data = {
            "eventId": self.event_id,
            "targetEntityType": self.target_entity_type,
            "targetEntityId": self.target_entity_id,
            "action": self.action,
            "actorId": self.actor_id,
            "actorName": self.actor_name,
            "actorRole": self.actor_role,
            "timestamp": self.timestamp.isoformat(),
            "correlationId": self.correlation_id,
        }
        if self.previous_state:
            data["previousState"] = self.previous_state
        if self.new_state:
            data["newState"] = self.new_state
        if self.previous_version is not None:
            data["previousVersion"] = self.previous_version
        if self.new_version is not None:
            data["newVersion"] = self.new_version
        if self.quantity_delta is not None:
            data["quantityDelta"] = self.quantity_delta
        if self.reason:
            data["reason"] = self.reason
        return data


ROLE_CHOICES = [
    ("COLLECTION_COORDINATOR", "Collection Coordinator"),
    ("SHELTER_COORDINATOR", "Shelter Coordinator"),
    ("VOLUNTEER", "Volunteer"),
    ("ADMIN", "Platform Administrator"),
]

ACCOUNT_STATUS_CHOICES = [
    ("ACTIVE", "Active"),
    ("DEACTIVATED", "Deactivated"),
]


class UserProfile(models.Model):
    user_id = models.CharField(max_length=64, primary_key=True)
    email = models.EmailField(unique=True)
    email_verified = models.BooleanField(default=False)
    password_hash = models.CharField(max_length=256)
    full_name = models.CharField(max_length=120)
    display_name = models.CharField(max_length=80)
    phone = models.CharField(max_length=32, blank=True, default="")
    role = models.CharField(max_length=32, choices=ROLE_CHOICES, default="VOLUNTEER")
    organisation = models.CharField(max_length=120, default="FrostLink Relief Network (Demo)")
    scope_id = models.CharField(max_length=64, blank=True, default="")
    account_status = models.CharField(max_length=16, choices=ACCOUNT_STATUS_CHOICES, default="ACTIVE")
    auth_provider = models.CharField(max_length=32, default="local-demo")
    notification_prefs = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def permission_summary(self) -> list[str]:
        if self.role == "ADMIN":
            return [
                "Manage all collection points and inventory",
                "Manage all shelter requests",
                "Manage all reservations and deliveries",
                "View platform-wide audit trail",
                "Manage users, roles, scopes, and demo data",
            ]
        if self.role == "COLLECTION_COORDINATOR":
            return [
                "Manage assigned collection point inventory",
                "Record donations, adjustments, and quarantine",
                "Cancel unpicked reservations at assigned hub",
                "View scoped audit records",
            ]
        if self.role == "SHELTER_COORDINATOR":
            return [
                "Create and update assigned shelter requests",
                "Acknowledge completed deliveries",
                "View scoped audit records",
            ]
        return [
            "Browse open shelter requests and usable stock",
            "Create reservations and manage own pickups",
            "Mark own pickups picked up or delivered",
            "Cancel own unpicked reservations",
            "View own audit records",
        ]

    def to_safe_dict(self) -> dict:
        return {
            "userId": self.user_id,
            "email": self.email,
            "emailVerified": self.email_verified,
            "fullName": self.full_name,
            "displayName": self.display_name,
            "phone": self.phone,
            "role": self.role,
            "organisation": self.organisation,
            "scopeId": self.scope_id,
            "accountStatus": self.account_status,
            "authProvider": self.auth_provider,
            "notificationPrefs": self.notification_prefs or {},
            "permissions": self.permission_summary(),
            "createdAt": self.created_at.isoformat(),
            "updatedAt": self.updated_at.isoformat(),
            "isDemo": self.auth_provider == "local-demo",
        }


class AuthSession(models.Model):
    token = models.CharField(max_length=96, primary_key=True)
    user = models.ForeignKey(UserProfile, on_delete=models.CASCADE, related_name="sessions")
    created_at = models.DateTimeField(auto_now_add=True)

