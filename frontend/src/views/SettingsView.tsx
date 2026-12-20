'use client';

import { useEffect, useState } from 'react';
import { Bell, Lock, LogOut, ShieldCheck, Sliders, UserCog, Users } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { ROLE_LABELS } from '../lib/format';
import type { UserProfile, UserRole } from '../types';

type SettingsSection = 'preferences' | 'workspace' | 'notifications' | 'security' | 'admin';

interface Props {
  profile: UserProfile;
  actorKey?: string;
  onProfileUpdated: (next: UserProfile) => void;
  onLogout: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
  onRefreshAll: () => Promise<void>;
}

const NOTIF_LABELS: Record<string, string> = {
  newReservations: 'New reservation notifications',
  stockChanges: 'Stock level changes',
  cancellations: 'Reservation cancellations',
  deliveryAcknowledgements: 'Delivery acknowledgements',
  allocatedReservations: 'New reservations allocated to my shelter',
  pickupUpdates: 'Pickup updates',
  deliveryCompleted: 'Delivery completion',
  requestFulfilment: 'Shelter request fulfilment updates',
  reservationConfirmations: 'Reservation confirmations',
  conflictAlerts: 'Reservation conflict notifications',
  pickupReminders: 'Pickup reminders',
  deliveryUpdates: 'Delivery status updates',
  roleChanges: 'Role and access changes',
};

export function SettingsView({
  profile,
  actorKey,
  onProfileUpdated,
  onLogout,
  onToast,
  onRefreshAll,
}: Props) {
  const isAdmin = profile.role === 'ADMIN';
  const [section, setSection] = useState<SettingsSection>('workspace');
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [phone, setPhone] = useState(profile.phone);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefs, setPrefs] = useState<Record<string, boolean>>(profile.notificationPrefs ?? {});
  const [savingNotif, setSavingNotif] = useState(false);

  // Admin state
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [adminBusy, setAdminBusy] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setPhone(profile.phone);
    setPrefs(profile.notificationPrefs ?? {});
  }, [profile]);

  async function savePersonalPreferences() {
    setSavingPrefs(true);
    try {
      const res = await api.updateMyProfile(
        { displayName: displayName.trim(), phone: phone.trim() },
        actorKey,
      );
      onProfileUpdated(res.data.user);
      onToast('Personal preferences saved.');
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Unable to save preferences.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  }

  useEffect(() => {
    if (!isAdmin || section !== 'admin') return;
    api
      .adminListUsers(search, roleFilter, actorKey)
      .then((res) => setUsers(res.data.users))
      .catch((err) =>
        onToast(err instanceof ApiError ? err.message : 'Unable to load users.', 'error'),
      );
  }, [isAdmin, section, search, roleFilter, actorKey, onToast]);

  async function saveNotifications() {
    setSavingNotif(true);
    try {
      const res = await api.updateMyNotifications(prefs, actorKey);
      onProfileUpdated(res.data.user);
      onToast('Notification preferences saved.');
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Failed to save preferences.', 'error');
    } finally {
      setSavingNotif(false);
    }
  }

  async function handleAdminUpdate(
    targetUser: UserProfile,
    patch: { role?: UserRole; scopeId?: string; accountStatus?: 'ACTIVE' | 'DEACTIVATED' },
  ) {
    setAdminBusy(targetUser.userId);
    try {
      const res = await api.adminUpdateUser(targetUser.userId, patch, actorKey);
      setUsers((prev) => prev.map((u) => (u.userId === targetUser.userId ? res.data.user : u)));
      onToast(`Updated ${targetUser.displayName}.`);
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Admin update rejected.', 'error');
    } finally {
      setAdminBusy(null);
    }
  }

  async function handleDemoReset() {
    if (
      !window.confirm(
        'Reset all demonstration inventory, requests, and reservations back to the default seeded dataset?',
      )
    ) {
      return;
    }
    try {
      await api.resetDemo(actorKey ?? 'admin', 'standard');
      await onRefreshAll();
      onToast('Demo environment reset to default seed.');
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Reset failed.', 'error');
    }
  }

  const navItems: Array<{ id: SettingsSection; label: string; Icon: typeof Sliders }> = [
    { id: 'preferences', label: 'Personal Preferences', Icon: Sliders },
    { id: 'workspace', label: 'Workspace & Access', Icon: ShieldCheck },
    { id: 'notifications', label: 'Notifications', Icon: Bell },
    { id: 'security', label: 'Security & Sign out', Icon: Lock },
    ...(isAdmin ? [{ id: 'admin' as const, label: 'Administration', Icon: Users }] : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#2F4534]">Settings</h1>
        <p className="mt-1 text-sm text-[#5E755F]">
          Role-specific notifications, security controls, and platform access.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Settings Navigation */}
        <nav
          aria-label="Settings sections"
          className="flex flex-row gap-2 overflow-x-auto pb-1 lg:col-span-3 lg:flex-col lg:overflow-visible"
        >
          {navItems.map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex min-h-[42px] shrink-0 items-center gap-2.5 rounded-full px-4 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#2F4534] text-[#F9F2E9]'
                    : 'border border-[#D4DFCE] bg-white text-[#5E755F] hover:bg-[#E8EFE4] hover:text-[#2F4534] lg:border-transparent'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Main Content Panel */}
        <div className="space-y-5 lg:col-span-9">
          {section === 'preferences' && (
            <section className="rounded-[22px] border border-[#D4DFCE] bg-white p-6">
              <h2 className="text-base font-semibold text-[#2F4534]">Personal Preferences</h2>
              <p className="mt-1 text-xs text-[#5E755F]">
                Update your permitted display details. Role, organisation, and scope are controlled
                by administrators.
              </p>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="st-display" className="mb-1.5 block text-xs font-medium text-[#5E755F]">
                    Display name
                  </label>
                  <input
                    id="st-display"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
                  />
                </div>
                <div>
                  <label htmlFor="st-phone" className="mb-1.5 block text-xs font-medium text-[#5E755F]">
                    Phone number
                  </label>
                  <input
                    id="st-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Not provided"
                    className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
                  />
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={savingPrefs}
                  onClick={savePersonalPreferences}
                  className="min-h-[44px] w-full rounded-full bg-[#2F4534] px-6 text-sm font-medium text-[#F9F2E9] hover:bg-[#3E5A44] disabled:opacity-60 sm:w-auto"
                >
                  {savingPrefs ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  disabled={savingPrefs}
                  onClick={() => {
                    setDisplayName(profile.displayName);
                    setPhone(profile.phone);
                  }}
                  className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] px-5 text-sm font-medium text-[#2F4534] hover:bg-[#E8EFE4] disabled:opacity-60 sm:w-auto"
                >
                  Cancel
                </button>
              </div>
            </section>
          )}

          {section === 'workspace' && (
            <section className="rounded-[22px] border border-[#D4DFCE] bg-white p-6">
              <div className="flex items-center gap-2 text-base font-semibold text-[#2F4534]">
                <UserCog className="h-4.5 w-4.5" aria-hidden="true" />
                Workspace &amp; Effective Permissions
              </div>
              <p className="mt-1 text-xs text-[#5E755F]">
                Role and scope are read-only for non-admin accounts and verified by the backend on
                every request.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-[#F4F6EE] p-4">
                  <div className="text-[11px] font-medium text-[#5E755F] uppercase">Current role</div>
                  <div className="mt-1 text-sm font-semibold text-[#2F4534]">
                    {ROLE_LABELS[profile.role]}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#F4F6EE] p-4">
                  <div className="text-[11px] font-medium text-[#5E755F] uppercase">Scope</div>
                  <div className="mt-1 font-mono-code text-sm font-semibold text-[#2F4534]">
                    {profile.scopeId || 'Role-scoped default'}
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <div className="mb-2 text-xs font-semibold text-[#2F4534]">Effective permissions</div>
                <ul className="space-y-2 text-sm text-[#4F6351]">
                  {profile.permissions.map((perm) => (
                    <li key={perm} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#4C7352]" />
                      {perm}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {section === 'notifications' && (
            <section className="rounded-[22px] border border-[#D4DFCE] bg-white p-6">
              <h2 className="text-base font-semibold text-[#2F4534]">
                Notifications — {ROLE_LABELS[profile.role]}
              </h2>
              <p className="mt-1 text-xs text-[#5E755F]">
                Preferences are stored per account on the backend. In-app notifications are active;
                SNS/email delivery is reserved for AWS production deployment.
              </p>
              <div className="mt-5 divide-y divide-[#E9EFE5]">
                {Object.keys(prefs).map((key) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center justify-between gap-4 py-3.5 text-sm"
                  >
                    <span className="text-[#2F4534]">{NOTIF_LABELS[key] ?? key}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs[key])}
                      onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                      className="h-4.5 w-4.5 accent-[#2F4534]"
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                disabled={savingNotif}
                onClick={saveNotifications}
                className="mt-5 min-h-[44px] rounded-full bg-[#2F4534] px-6 text-sm font-medium text-[#F9F2E9] hover:bg-[#3E5A44] disabled:opacity-60"
              >
                {savingNotif ? 'Saving...' : 'Save notification preferences'}
              </button>
            </section>
          )}

          {section === 'security' && (
            <section className="space-y-5 rounded-[22px] border border-[#D4DFCE] bg-white p-6">
              <div>
                <h2 className="text-base font-semibold text-[#2F4534]">Security &amp; Session</h2>
                <p className="mt-1 text-xs text-[#5E755F]">
                  Password resets and email verification are routed through Amazon Cognito in AWS
                  production deployments.
                </p>
              </div>
              <dl className="divide-y divide-[#E9EFE5] text-sm">
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#5E755F]">Authentication provider</dt>
                  <dd className="font-mono-code text-xs font-medium text-[#2F4534]">
                    {profile.authProvider === 'local-demo'
                      ? 'Local Django Session (Cognito-ready)'
                      : 'Amazon Cognito'}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#5E755F]">Email verification</dt>
                  <dd className="text-xs font-medium text-[#2F4534]">
                    {profile.emailVerified ? 'Verified' : 'Pending verification'}
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#EAC4C4] bg-[#FDF6F6] px-5 text-sm font-medium text-[#A62626] hover:bg-[#FBECEC]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </button>
            </section>
          )}

          {section === 'admin' && isAdmin && (
            <div className="space-y-5">
              <section className="rounded-[22px] border border-[#D4DFCE] bg-white p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-[#2F4534]">User &amp; Role Management</h2>
                    <p className="text-xs text-[#5E755F]">
                      Assign roles, scopes, and account status. Changes are audited.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search users..."
                      className="min-h-[38px] rounded-full border border-[#C9D6C3] px-3.5 text-xs"
                    />
                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      className="min-h-[38px] rounded-full border border-[#C9D6C3] bg-white px-3 text-xs"
                    >
                      <option value="ALL">All roles</option>
                      <option value="VOLUNTEER">Volunteer</option>
                      <option value="COLLECTION_COORDINATOR">Collection Coord.</option>
                      <option value="SHELTER_COORDINATOR">Shelter Coord.</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                  </div>
                </div>

                <div className="mt-5 divide-y divide-[#E9EFE5]">
                  {users.map((u) => {
                    const isSelf = u.userId === profile.userId;
                    return (
                      <div
                        key={u.userId}
                        className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <div className="text-sm font-medium text-[#2F4534]">
                            {u.fullName}{' '}
                            {isSelf && (
                              <span className="text-[11px] text-[#5E755F]">(you)</span>
                            )}
                          </div>
                          <div className="font-mono-code text-xs text-[#5E755F]">
                            {u.email} · {u.accountStatus}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Role for ${u.fullName}`}
                            disabled={isSelf || adminBusy === u.userId}
                            value={u.role}
                            onChange={(e) =>
                              handleAdminUpdate(u, { role: e.target.value as UserRole })
                            }
                            className="min-h-[36px] rounded-full border border-[#C9D6C3] bg-white px-3 text-xs disabled:opacity-50"
                          >
                            <option value="VOLUNTEER">Volunteer</option>
                            <option value="COLLECTION_COORDINATOR">Collection Coordinator</option>
                            <option value="SHELTER_COORDINATOR">Shelter Coordinator</option>
                            <option value="ADMIN">Admin</option>
                          </select>
                          <button
                            type="button"
                            disabled={isSelf || adminBusy === u.userId}
                            onClick={() =>
                              handleAdminUpdate(u, {
                                accountStatus:
                                  u.accountStatus === 'ACTIVE' ? 'DEACTIVATED' : 'ACTIVE',
                              })
                            }
                            className="min-h-[36px] rounded-full border border-[#C9D6C3] px-3 text-xs font-medium text-[#2F4534] hover:bg-[#E8EFE4] disabled:opacity-50"
                          >
                            {u.accountStatus === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-[22px] border border-[#EAC4C4] bg-[#FDF6F6] p-6">
                <h3 className="text-sm font-semibold text-[#A62626]">
                  Platform Demo Controls (Admin Only)
                </h3>
                <p className="mt-1 text-xs text-[#7D3A3A]">
                  Environment: {profile.isDemo ? 'Local Demo Mode' : 'Production (AWS)'}.{' '}
                  {profile.isDemo
                    ? 'Resets seeded inventory, requests, and reservations.'
                    : 'Demo reset is disabled in production to protect live operational data.'}
                </p>
                <button
                  type="button"
                  disabled={!profile.isDemo}
                  onClick={handleDemoReset}
                  className="mt-4 min-h-[40px] rounded-full bg-[#A62626] px-5 text-xs font-medium text-white hover:bg-[#8A1F1F] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Reset demo environment
                </button>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
