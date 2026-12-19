import type { ItemType, UserRole } from '../types';

export const ITEM_LABELS: Record<ItemType, string> = {
  BLANKET: 'Winter Blankets',
  JACKET: 'Insulated Jackets',
  THERMAL_KIT: 'Thermal Kits',
  SOCKS_PACK: 'Wool Socks Packs',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  COLLECTION_COORDINATOR: 'Collection Coordinator',
  SHELTER_COORDINATOR: 'Shelter Coordinator',
  VOLUNTEER: 'Volunteer',
  ADMIN: 'Admin',
};

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
