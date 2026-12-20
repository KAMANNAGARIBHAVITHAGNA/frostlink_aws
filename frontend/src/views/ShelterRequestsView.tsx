import { useState, type FormEvent } from 'react';
import { Plus, ShieldAlert } from 'lucide-react';
import { PriorityBadge, RequestStatusBadge } from '../components/StatusBadge';
import { api, ApiError } from '../lib/api';
import { ITEM_LABELS } from '../lib/format';
import type { DemoActor, ItemType, Priority, Shelter, ShelterRequest } from '../types';

interface Props {
  actor: DemoActor;
  shelters: Shelter[];
  requests: ShelterRequest[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function ShelterRequestsView({ actor, shelters, requests, onRefresh, onToast }: Props) {
  const canEdit = actor.role === 'SHELTER_COORDINATOR' || actor.role === 'ADMIN';
  const availableShelters =
    actor.role === 'SHELTER_COORDINATOR' && actor.scopeId
      ? shelters.filter((s) => s.shelterId === actor.scopeId)
      : shelters;
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'FULFILLED' | 'CLOSED'>('ALL');
  const [showCreate, setShowCreate] = useState(false);

  const [shelterId, setShelterId] = useState(
    (actor.role === 'SHELTER_COORDINATOR' && actor.scopeId) ||
      availableShelters[0]?.shelterId ||
      shelters[0]?.shelterId ||
      'sh-north',
  );
  const [itemType, setItemType] = useState<ItemType>('BLANKET');
  const [requested, setRequested] = useState('10');
  const [priority, setPriority] = useState<Priority>('HIGH');
  const [dueDate, setDueDate] = useState('2026-12-20');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const counts = {
    ALL: requests.filter((r) => r.status === 'OPEN').length,
    OPEN: requests.filter((r) => r.status === 'OPEN').length,
    FULFILLED: requests.filter((r) => r.status === 'FULFILLED').length,
    CLOSED: requests.filter((r) => r.status === 'CLOSED').length,
  };

  const filtered = requests.filter((r) => {
    if (statusFilter === 'ALL') return r.status !== 'FULFILLED' && r.status !== 'CLOSED';
    return r.status === statusFilter;
  });

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const qty = Number(requested);
    if (!Number.isInteger(qty) || qty <= 0) {
      onToast('Requested quantity must be a positive integer.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.createShelterRequest(actor.key, {
        shelterId,
        itemType,
        requested: qty,
        priority,
        dueDate,
        notes: notes.trim() || undefined,
      });
      setNotes('');
      setShowCreate(false);
      await onRefresh();
      onToast(`Created request for ${qty} ${ITEM_LABELS[itemType]}.`);
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Failed to create request.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleClose(req: ShelterRequest) {
    setSaving(true);
    try {
      await api.updateShelterRequest(actor.key, req.requestId, {
        expectedVersion: req.version,
        status: req.status === 'OPEN' ? 'CLOSED' : 'OPEN',
        reason: req.status === 'OPEN' ? 'Closed by shelter coordinator' : 'Reopened by coordinator',
      });
      await onRefresh();
      onToast(`Request ${req.requestId} updated.`);
    } catch (err) {
      if (err instanceof ApiError && (err.statusCode === 409 || err.refreshRequired)) {
        await onRefresh();
      }
      onToast(err instanceof ApiError ? err.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#2F4534]">
            Shelter requests
          </h1>
          <p className="mt-1 text-sm text-[#5E755F]">
            Versioned demand records protect volunteers from reserving against stale needs.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-[#2F4534] px-5 text-sm font-medium text-[#F9F2E9] hover:bg-[#3E5A44]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New shelter request
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="flex items-start gap-2.5 rounded-[18px] border border-[#C9D6C3] bg-[#E8EFE4] p-4 text-sm text-[#2F4534]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Only <strong>Shelter Coordinators</strong> and <strong>Admins</strong> can publish or close
            shelter needs.
          </span>
        </div>
      )}

      {showCreate && canEdit && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-[22px] border border-[#D4DFCE] bg-white p-5"
        >
          <h2 className="text-base font-semibold text-[#2F4534]">Publish shelter need</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5E755F]">Shelter</label>
              <select
                value={shelterId}
                onChange={(e) => setShelterId(e.target.value)}
                className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
              >
                {availableShelters.map((s) => (
                  <option key={s.shelterId} value={s.shelterId}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5E755F]">Item</label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as ItemType)}
                className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
              >
                {(Object.keys(ITEM_LABELS) as ItemType[]).map((k) => (
                  <option key={k} value={k}>
                    {ITEM_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5E755F]">Quantity</label>
              <input
                type="number"
                min={1}
                step={1}
                required
                value={requested}
                onChange={(e) => setRequested(e.target.value)}
                className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534] tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5E755F]">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
              >
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="NORMAL">Normal</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5E755F]">Due date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
              />
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Intake details or sizing preferences (optional)"
              className="min-h-[44px] flex-1 rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded-full bg-[#2F4534] px-6 text-sm font-medium text-[#F9F2E9] transition-colors hover:bg-[#3E5A44] disabled:opacity-60"
              >
                {saving ? 'Publishing...' : 'Publish'}
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="min-h-[44px] rounded-full border border-[#C9D6C3] bg-white px-5 text-sm font-medium text-[#2F4534] transition-colors hover:bg-[#E8EFE4]"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', 'OPEN', 'FULFILLED', 'CLOSED'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`min-h-[38px] rounded-full border px-4 text-xs font-medium transition-colors ${
              statusFilter === st
                ? 'border-[#2F4534] bg-[#2F4534] text-[#F9F2E9]'
                : 'border-[#D4DFCE] bg-white text-[#5E755F] hover:bg-[#E8EFE4] hover:text-[#2F4534]'
            }`}
          >
            {st === 'ALL' ? 'Active requests' : st[0] + st.slice(1).toLowerCase()} ({counts[st]})
          </button>
        ))}
      </div>

      {/* Request cards */}
      {filtered.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-[#C9D6C3] bg-white/70 p-8 text-center">
          <div className="text-sm font-semibold text-[#2F4534]">
            {statusFilter === 'FULFILLED'
              ? 'No fulfilled requests yet'
              : statusFilter === 'CLOSED'
                ? 'No closed requests'
                : 'No active shelter requests'}
          </div>
          <p className="mt-1 text-xs text-[#5E755F]">
            {statusFilter === 'FULFILLED'
              ? 'Requests move here automatically once 100% of requested units are marked Delivered. Reserved units stay Open until delivered.'
              : statusFilter === 'CLOSED'
                ? 'Closed requests that are not yet fully delivered will appear here and can be reopened.'
                : 'Publish a new shelter request or reopen a closed unfulfilled request.'}
          </p>
        </div>
      ) : (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filtered.map((req) => {
          const pct = Math.min(100, Math.round(((req.fulfilled + req.reservedIncoming) / req.requested) * 100));
          return (
            <article
              key={req.requestId}
              className="flex flex-col justify-between rounded-[22px] border border-[#D4DFCE] bg-white p-5 transition-colors hover:border-[#2F4534]/40"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-base font-semibold text-[#17283B]">{req.shelterName}</div>
                    <div className="text-sm text-[#4C5D67]">{ITEM_LABELS[req.itemType]}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <PriorityBadge priority={req.priority} />
                    <RequestStatusBadge status={req.status} />
                  </div>
                </div>

                {req.notes && <p className="text-xs text-[#5F7079]">{req.notes}</p>}

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs tabular-nums">
                    <span className="font-medium text-[#17283B]">
                      {req.remainingUnallocated} unallocated
                    </span>
                    <span className="text-[#5F7079]">
                      {req.fulfilled} delivered · {req.reservedIncoming} reserved · {req.requested} total
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-sm bg-[#EEF2EF]">
                    <div
                      className="h-full bg-[#2F6F62] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#EEF2EF] pt-3 text-xs text-[#5F7079]">
                <span className="font-mono-code">
                  Due {req.dueDate} · v{req.version}
                </span>
                {canEdit && req.status !== 'FULFILLED' && req.fulfilled < req.requested && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleClose(req)}
                    className="min-h-[34px] rounded-full border border-[#C9D6C3] px-3.5 font-medium text-[#2F4534] hover:bg-[#E8EFE4]"
                  >
                    {req.status === 'OPEN' ? 'Close request' : 'Reopen'}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      )}
    </div>
  );
}
