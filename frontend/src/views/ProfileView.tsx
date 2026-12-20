'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { BadgeCheck, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { ROLE_LABELS, formatDateTime } from '../lib/format';
import type { UserProfile } from '../types';

interface Props {
  profile: UserProfile;
  actorKey?: string;
  onProfileUpdated: (next: UserProfile) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function ProfileView({ profile, actorKey, onProfileUpdated, onToast }: Props) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [phone, setPhone] = useState(profile.phone);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(profile.fullName);
    setDisplayName(profile.displayName);
    setPhone(profile.phone);
  }, [profile.userId, profile.fullName, profile.displayName, profile.phone]);

  const initials = profile.displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const dirty =
    fullName !== profile.fullName || displayName !== profile.displayName || phone !== profile.phone;

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateMyProfile(
        {
          fullName: fullName.trim(),
          displayName: displayName.trim(),
          phone: phone.trim(),
        },
        actorKey,
      );
      onProfileUpdated(res.data.user);
      onToast('Profile changes saved.');
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setFullName(profile.fullName);
    setDisplayName(profile.displayName);
    setPhone(profile.phone);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#2F4534]">Profile</h1>
        <p className="mt-1 text-sm text-[#5E755F]">
          Personal details are editable. Role, user ID, organisation, and scope are enforced by the
          backend.
        </p>
      </div>

      {/* Top identity summary */}
      <div className="flex flex-col gap-5 rounded-[22px] border border-[#D4DFCE] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#2F4534] text-xl font-semibold text-[#F9F2E9]">
            {initials || 'FL'}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-[#2F4534]">{profile.fullName}</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E8EFE4] px-2.5 py-0.5 text-[11px] font-medium text-[#2F4534]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#4C7352]" aria-hidden="true" />
                {ROLE_LABELS[profile.role]}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5E755F]">
              <span>{profile.email}</span>
              {profile.emailVerified ? (
                <span className="inline-flex items-center gap-1 text-[#4C7352]">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified
                </span>
              ) : (
                <span>Unverified</span>
              )}
            </div>
          </div>
        </div>
        <span className="self-start rounded-full border border-[#C9D6C3] bg-[#F4F6EE] px-3 py-1 font-mono-code text-xs text-[#2F4534] sm:self-center">
          {profile.accountStatus}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Editable personal information */}
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-[22px] border border-[#D4DFCE] bg-white p-6 lg:col-span-7"
        >
          <h3 className="text-base font-semibold text-[#2F4534]">Personal information</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pf-full" className="mb-1.5 block text-xs font-medium text-[#5E755F]">
                Full name
              </label>
              <input
                id="pf-full"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
              />
            </div>
            <div>
              <label htmlFor="pf-display" className="mb-1.5 block text-xs font-medium text-[#5E755F]">
                Display name
              </label>
              <input
                id="pf-display"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
              />
            </div>
            <div>
              <label htmlFor="pf-phone" className="mb-1.5 block text-xs font-medium text-[#5E755F]">
                Phone number
              </label>
              <input
                id="pf-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Not provided"
                className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5E755F]">
                Email address (read-only)
              </label>
              <input
                readOnly
                value={profile.email}
                className="min-h-[44px] w-full rounded-full border border-[#E4ECE0] bg-[#F4F6EE] px-4 text-sm text-[#5E755F]"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="submit"
              disabled={!dirty || saving}
              className="min-h-[44px] rounded-full bg-[#2F4534] px-6 text-sm font-medium text-[#F9F2E9] hover:bg-[#3E5A44] disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={handleCancel}
              className="min-h-[44px] rounded-full border border-[#C9D6C3] px-5 text-sm font-medium text-[#2F4534] hover:bg-[#E8EFE4] disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </form>

        {/* Read-only workspace information */}
        <section className="space-y-4 rounded-[22px] border border-[#D4DFCE] bg-white p-6 lg:col-span-5">
          <h3 className="text-base font-semibold text-[#2F4534]">Workspace &amp; access</h3>
          <dl className="divide-y divide-[#E9EFE5] text-sm">
            {[
              { label: 'User ID', value: profile.userId, mono: true },
              { label: 'Assigned role', value: ROLE_LABELS[profile.role] },
              { label: 'Organisation', value: profile.organisation },
              {
                label: 'Operational scope',
                value: profile.scopeId || 'All permitted (role-scoped)',
                mono: Boolean(profile.scopeId),
              },
              {
                label: 'Account created',
                value: profile.createdAt ? formatDateTime(profile.createdAt) : 'Not provided',
              },
              { label: 'Account status', value: profile.accountStatus },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-xs text-[#5E755F]">{row.label}</dt>
                <dd
                  className={`text-right text-xs font-medium text-[#2F4534] ${
                    row.mono ? 'font-mono-code' : ''
                  }`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
