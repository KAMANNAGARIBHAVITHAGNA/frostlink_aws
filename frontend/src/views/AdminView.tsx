'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, ShieldAlert, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { ROLE_LABELS } from '../lib/format';
import type { UserProfile, UserRole } from '../types';

interface Props {
  profile: UserProfile;
  actorKey?: string;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const ROLE_MATRIX: Array<{ capability: string; cc: boolean; sc: boolean; vol: boolean; adm: boolean }> = [
  { capability: 'View own profile & edit permitted details', cc: true, sc: true, vol: true, adm: true },
  { capability: 'Change own role', cc: false, sc: false, vol: false, adm: false },
  { capability: 'Manage collection inventory', cc: true, sc: false, vol: false, adm: true },
  { capability: 'Manage shelter requests', cc: false, sc: true, vol: false, adm: true },
  { capability: 'Create reservations & manage own pickups', cc: false, sc: false, vol: true, adm: true },
  { capability: 'View scoped audit records (Admin: All)', cc: true, sc: true, vol: true, adm: true },
  { capability: 'Manage users & assign roles (incl. Admin)', cc: false, sc: false, vol: false, adm: true },
  { capability: 'Reset demo environment', cc: false, sc: false, vol: false, adm: true },
];

export function AdminView({ profile, actorKey, onToast }: Props) {
  const isAdmin = profile.role === 'ADMIN';
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Grant role by email form
  const [grantEmail, setGrantEmail] = useState('');
  const [grantRole, setGrantRole] = useState<UserRole>('ADMIN');
  const [grantScope, setGrantScope] = useState('');
  const [granting, setGranting] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await api.adminListUsers(search, roleFilter, actorKey);
      setUsers(res.data.users);
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Unable to load users.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, search, roleFilter, actorKey, onToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  if (!isAdmin) {
    return (
      <div className="flex items-start gap-2.5 rounded-[18px] border border-[#EAC4C4] bg-[#FDF6F6] p-5 text-sm text-[#A62626]">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold">Administrator access required</p>
          <p className="mt-0.5 text-xs">
            This page is restricted strictly to Platform Administrators.
          </p>
        </div>
      </div>
    );
  }

  async function handleGrantByEmail(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = grantEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      onToast('Enter a valid email address.', 'error');
      return;
    }
    setGranting(true);
    try {
      const res = await api.adminGrantRole(
        {
          email: cleanEmail,
          role: grantRole,
          scopeId:
            grantRole === 'COLLECTION_COORDINATOR' || grantRole === 'SHELTER_COORDINATOR'
              ? grantScope.trim()
              : undefined,
        },
        actorKey,
      );
      setGrantEmail('');
      setGrantScope('');
      await loadUsers();
      onToast(
        res.data.appliedImmediately
          ? `Promoted ${cleanEmail} to ${ROLE_LABELS[grantRole]} immediately.`
          : `Pre-authorized ${cleanEmail} as ${ROLE_LABELS[grantRole]}. Applied automatically on next sign-in.`,
      );
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Failed to grant role.', 'error');
    } finally {
      setGranting(false);
    }
  }

  async function handleUpdateUser(
    target: UserProfile,
    patch: { role?: UserRole; scopeId?: string; accountStatus?: 'ACTIVE' | 'DEACTIVATED' },
  ) {
    setBusyId(target.userId);
    try {
      const res = await api.adminUpdateUser(target.userId, patch, actorKey);
      setUsers((prev) => prev.map((u) => (u.userId === target.userId ? res.data.user : u)));
      onToast(`Updated ${target.displayName}.`);
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Update rejected.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#2F4534]">
            Administration
          </h1>
          <p className="mt-1 text-sm text-[#5E755F]">
            Manage registered users, assign Admin &amp; Coordinator roles by email, and review RBAC
            boundaries.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#C9D6C3] bg-white px-3.5 py-1.5 text-xs font-medium text-[#2F4534]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#4C7352]" aria-hidden="true" />
          {profile.isDemo ? 'Local Demo Mode' : 'AWS Production · DynamoDB'}
        </span>
      </div>

      {/* Grant Role / Add Admin by Email */}
      <form
        onSubmit={handleGrantByEmail}
        className="space-y-4 rounded-[22px] border border-[#D4DFCE] bg-white p-6"
      >
        <div className="flex items-center gap-2 text-base font-semibold text-[#2F4534]">
          <UserPlus className="h-4.5 w-4.5" aria-hidden="true" />
          Assign role or add Admin by email
        </div>
        <p className="text-xs text-[#5E755F]">
          If the user already exists, their role updates immediately. If they haven&apos;t signed up
          yet, the grant is stored in DynamoDB and applied automatically on their first Cognito
          sign-in.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="adm-email" className="mb-1.5 block text-xs font-medium text-[#5E755F]">
              Email address
            </label>
            <input
              id="adm-email"
              type="email"
              required
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              placeholder="teammate@example.com"
              className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
            />
          </div>
          <div>
            <label htmlFor="adm-role" className="mb-1.5 block text-xs font-medium text-[#5E755F]">
              Role to assign
            </label>
            <select
              id="adm-role"
              value={grantRole}
              onChange={(e) => setGrantRole(e.target.value as UserRole)}
              className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
            >
              <option value="ADMIN">Admin</option>
              <option value="COLLECTION_COORDINATOR">Collection Coordinator</option>
              <option value="SHELTER_COORDINATOR">Shelter Coordinator</option>
              <option value="VOLUNTEER">Volunteer</option>
            </select>
          </div>
          <div>
            <label htmlFor="adm-scope" className="mb-1.5 block text-xs font-medium text-[#5E755F]">
              Scope ID (coordinators only)
            </label>
            <input
              id="adm-scope"
              disabled={grantRole === 'ADMIN' || grantRole === 'VOLUNTEER'}
              value={grantScope}
              onChange={(e) => setGrantScope(e.target.value)}
              placeholder={
                grantRole === 'COLLECTION_COORDINATOR'
                  ? 'e.g. pt-central'
                  : grantRole === 'SHELTER_COORDINATOR'
                    ? 'e.g. sh-north'
                    : 'Not required'
              }
              className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534] disabled:bg-[#F4F6EE] disabled:text-[#8A9D89]"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={granting}
              className="min-h-[44px] w-full rounded-full bg-[#2F4534] px-5 text-sm font-medium text-[#F9F2E9] transition-colors hover:bg-[#3E5A44] disabled:opacity-60"
            >
              {granting ? 'Assigning...' : 'Grant role'}
            </button>
          </div>
        </div>
      </form>

      {/* Registered Users */}
      <section className="rounded-[22px] border border-[#D4DFCE] bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-base font-semibold text-[#2F4534]">
            <Users className="h-4.5 w-4.5" aria-hidden="true" />
            Registered users ({users.length})
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              className="min-h-[38px] rounded-full border border-[#C9D6C3] px-4 text-xs text-[#2F4534]"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="min-h-[38px] rounded-full border border-[#C9D6C3] bg-white px-3 text-xs text-[#2F4534]"
            >
              <option value="ALL">All roles</option>
              <option value="ADMIN">Admin</option>
              <option value="COLLECTION_COORDINATOR">Collection Coordinator</option>
              <option value="SHELTER_COORDINATOR">Shelter Coordinator</option>
              <option value="VOLUNTEER">Volunteer</option>
            </select>
          </div>
        </div>

        <div className="mt-5 divide-y divide-[#E9EFE5]">
          {loading ? (
            <p className="py-6 text-sm text-[#5E755F]">Loading registered users...</p>
          ) : users.length === 0 ? (
            <p className="py-6 text-sm text-[#5E755F]">No users match your search.</p>
          ) : (
            users.map((u) => {
              const isSelf = u.userId === profile.userId;
              return (
                <div
                  key={u.userId}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="text-sm font-medium text-[#2F4534]">
                      {u.fullName || u.displayName}{' '}
                      {isSelf && <span className="text-[11px] text-[#5E755F]">(you)</span>}
                    </div>
                    <div className="font-mono-code text-xs text-[#5E755F]">
                      {u.email} · {u.accountStatus}
                      {u.scopeId ? ` · scope: ${u.scopeId}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Role for ${u.fullName}`}
                      disabled={isSelf || busyId === u.userId}
                      value={u.role}
                      onChange={(e) =>
                        handleUpdateUser(u, { role: e.target.value as UserRole })
                      }
                      className="min-h-[36px] rounded-full border border-[#C9D6C3] bg-white px-3 text-xs text-[#2F4534] disabled:opacity-50"
                    >
                      <option value="VOLUNTEER">Volunteer</option>
                      <option value="COLLECTION_COORDINATOR">Collection Coordinator</option>
                      <option value="SHELTER_COORDINATOR">Shelter Coordinator</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                    <button
                      type="button"
                      disabled={isSelf || busyId === u.userId}
                      onClick={() =>
                        handleUpdateUser(u, {
                          accountStatus: u.accountStatus === 'ACTIVE' ? 'DEACTIVATED' : 'ACTIVE',
                        })
                      }
                      className="min-h-[36px] rounded-full border border-[#C9D6C3] px-3.5 text-xs font-medium text-[#2F4534] hover:bg-[#E8EFE4] disabled:opacity-50"
                    >
                      {u.accountStatus === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* PRD Role & Permission Matrix */}
      <section className="overflow-hidden rounded-[22px] border border-[#D4DFCE] bg-white">
        <div className="border-b border-[#E4ECE0] px-6 py-4">
          <h2 className="text-base font-semibold text-[#2F4534]">Role Permission Matrix</h2>
          <p className="mt-0.5 text-xs text-[#5E755F]">
            Enforced strictly by the backend on every API call.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F4F6EE] font-medium text-[#5E755F]">
              <tr>
                <th className="px-6 py-3">Capability</th>
                <th className="px-4 py-3 text-center">Collection Coord.</th>
                <th className="px-4 py-3 text-center">Shelter Coord.</th>
                <th className="px-4 py-3 text-center">Volunteer</th>
                <th className="px-4 py-3 text-center">Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EFE5]">
              {ROLE_MATRIX.map((row) => (
                <tr key={row.capability}>
                  <td className="px-6 py-3 font-medium text-[#2F4534]">{row.capability}</td>
                  {[row.cc, row.sc, row.vol, row.adm].map((ok, i) => (
                    <td key={i} className="px-4 py-3 text-center">
                      {ok ? (
                        <Check className="mx-auto h-4 w-4 text-[#267A59]" aria-label="Yes" />
                      ) : (
                        <span className="text-[#B8C4B4]">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
