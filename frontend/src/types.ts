export type UserRole =
  | 'COLLECTION_COORDINATOR'
  | 'SHELTER_COORDINATOR'
  | 'VOLUNTEER'
  | 'ADMIN';

export type ItemType = 'BLANKET' | 'JACKET' | 'THERMAL_KIT' | 'SOCKS_PACK';
export type Priority = 'NORMAL' | 'HIGH' | 'CRITICAL';
export type RequestStatus = 'OPEN' | 'FULFILLED' | 'CLOSED';
export type ReservationStatus =
  | 'RESERVED'
  | 'PICKED_UP'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'ISSUE_REPORTED';

export interface DemoActor {
  key: string;
  userId: string;
  displayName: string;
  role: UserRole;
  scopeId?: string;
  isDemo: boolean;
}

export interface UserProfile {
  userId: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
  displayName: string;
  phone: string;
  role: UserRole;
  organisation: string;
  scopeId: string;
  accountStatus: 'ACTIVE' | 'DEACTIVATED';
  authProvider: string;
  notificationPrefs: Record<string, boolean>;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
}

export interface CollectionPoint {
  pointId: string;
  name: string;
  address: string;
  contactLabel: string;
  status: 'ACTIVE' | 'PAUSED';
  updatedAt: string;
}

export interface InventoryItem {
  pointId: string;
  pointName: string;
  itemType: ItemType;
  totalUsable: number;
  available: number;
  reserved: number;
  damaged: number;
  conditionNote: string;
  version: number;
  updatedAt: string;
}

export interface Shelter {
  shelterId: string;
  name: string;
  address: string;
  contactLabel: string;
  status: 'ACTIVE' | 'FULL';
}

export interface ShelterRequest {
  requestId: string;
  shelterId: string;
  shelterName: string;
  itemType: ItemType;
  requested: number;
  fulfilled: number;
  reservedIncoming: number;
  remainingUnallocated: number;
  priority: Priority;
  dueDate: string;
  status: RequestStatus;
  notes: string;
  version: number;
  updatedAt: string;
}

export interface Reservation {
  reservationId: string;
  referenceCode: string;
  pointId: string;
  pointName: string;
  shelterId: string;
  shelterName: string;
  requestId: string;
  volunteerId: string;
  volunteerName: string;
  itemType: ItemType;
  quantity: number;
  status: ReservationStatus;
  version: number;
  notes: string;
  issueReason?: string;
  cancelReason?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEvent {
  eventId: string;
  targetEntityType: string;
  targetEntityId: string;
  action: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
  previousState?: string;
  newState?: string;
  previousVersion?: number;
  newVersion?: number;
  quantityDelta?: number;
  correlationId: string;
  reason?: string;
}

export interface OverviewSummary {
  totalAvailable: number;
  totalReserved: number;
  totalDamaged: number;
  openRequestCount: number;
  totalUnallocatedDemand: number;
  activePickups: number;
  deliveredCount: number;
  storageMode: 'django-sqlite-transactional' | 'local-transactional' | 'aws-dynamodb';
  isDemoData: boolean;
}
