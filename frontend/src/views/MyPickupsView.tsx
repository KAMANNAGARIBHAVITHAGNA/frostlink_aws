import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { ReservationBadge } from '../components/StatusBadge';
import { api, ApiError } from '../lib/api';
import { ITEM_LABELS, formatDateTime } from '../lib/format';
import type { AuditEvent, DemoActor, Reservation } from '../types';

interface Props {
  actor: DemoActor;
  reservations: Reservation[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function MyPickupsView({ actor, reservations, onRefresh, onToast }: Props) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailEvents, setDetailEvents] = useState<Record<string, AuditEvent[]>>({});
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);

  async function toggleDetail(reservationId: string) {
    if (expandedId === reservationId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(reservationId);
    setDetailLoadingId(reservationId);
    try {
      const { data } = await api.getReservationDetail(actor.key, reservationId);
      setDetailEvents((prev) => ({ ...prev, [reservationId]: data.events }));
    } catch (err) {
      onToast(
        err instanceof ApiError ? err.message : 'Unable to load reservation timeline.',
        'error',
      );
    } finally {
      setDetailLoadingId(null);
    }
  }

  async function runAction(
    res: Reservation,
    action: 'pickup' | 'deliver' | 'cancel' | 'issue',
  ) {
    setBusyId(res.reservationId);
    try {
      if (action === 'pickup') {
        await api.markPickedUp(actor.key, res.reservationId, res.version);
        onToast(`${res.referenceCode} marked PICKED_UP.`);
      } else if (action === 'deliver') {
        await api.markDelivered(actor.key, res.reservationId, res.version);
        onToast(`${res.referenceCode} marked DELIVERED. Shelter fulfillment updated.`);
      } else if (action === 'issue') {
        await api.reportIssue(
          actor.key,
          res.reservationId,
          res.version,
          'Volunteer reported a delivery issue for coordinator review.',
        );
        onToast(`Issue reported for ${res.referenceCode}.`);
      } else {
        const confirmed = window.confirm(
          `Cancel ${res.referenceCode} and release ${res.quantity} ${ITEM_LABELS[res.itemType]} back to available stock?`,
        );
        if (!confirmed) {
          setBusyId(null);
          return;
        }
        await api.cancelReservation(actor.key, res.reservationId, res.version, 'Cancelled via UI');
        onToast(`${res.referenceCode} cancelled and stock released once.`);
      }
      await onRefresh();
    } catch (err) {
      onToast(err instanceof ApiError ? `${err.message} (${err.correlationId})` : 'Action failed.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  const heading =
    actor.role === 'VOLUNTEER'
      ? 'My pickups'
      : actor.role === 'SHELTER_COORDINATOR'
        ? 'Incoming deliveries'
        : actor.role === 'COLLECTION_COORDINATOR'
          ? 'Hub pickups'
          : 'All reservations';

  const visibleReservations = reservations.filter((r) => {
    if (actor.role === 'VOLUNTEER') return r.volunteerId === actor.userId;
    if (actor.role === 'SHELTER_COORDINATOR' && actor.scopeId) {
      return r.shelterId === actor.scopeId;
    }
    if (actor.role === 'COLLECTION_COORDINATOR' && actor.scopeId) {
      return r.pointId === actor.scopeId;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#2F4534]">
          {heading}
        </h1>
        <p className="mt-1 text-sm text-[#5E755F]">
          Lifecycle: <span className="font-mono-code text-xs">RESERVED → PICKED_UP → DELIVERED</span>.
          Cancellation releases stock transactionally exactly once.
        </p>
      </div>

      {visibleReservations.length === 0 ? (
        <div className="rounded-[22px] border border-[#D4DFCE] bg-white p-10 text-center">
          <p className="text-sm font-medium text-[#2F4534]">
            {actor.role === 'SHELTER_COORDINATOR'
              ? 'No incoming deliveries yet'
              : 'No reservations yet'}
          </p>
          <p className="mt-1 text-xs text-[#5E755F]">
            {actor.role === 'SHELTER_COORDINATOR'
              ? 'When a volunteer reserves and picks up stock for your shelter, you can acknowledge delivery here.'
              : 'Reserve a pickup from Explore to start tracking a delivery.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleReservations.map((res) => {
            const canPickup =
              res.status === 'RESERVED' &&
              (actor.role === 'ADMIN' || res.volunteerId === actor.userId);
            const canDeliver =
              (res.status === 'PICKED_UP' || res.status === 'ISSUE_REPORTED') &&
              (actor.role === 'ADMIN' ||
                actor.role === 'SHELTER_COORDINATOR' ||
                res.volunteerId === actor.userId);
            const canCancel =
              (res.status === 'RESERVED' &&
                (actor.role === 'ADMIN' ||
                  actor.role === 'COLLECTION_COORDINATOR' ||
                  res.volunteerId === actor.userId)) ||
              (res.status === 'ISSUE_REPORTED' && actor.role === 'ADMIN');
            const canIssue =
              res.status === 'PICKED_UP' &&
              (actor.role === 'ADMIN' || res.volunteerId === actor.userId);

            return (
              <article
                key={res.reservationId}
                className="rounded-[22px] border border-[#D4DFCE] bg-white p-5 transition-colors hover:border-[#2F4534]/40"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-sm font-semibold text-[#2F4534]">
                        {res.referenceCode}
                      </span>
                      <ReservationBadge status={res.status} />
                      <span className="font-mono-code text-xs text-[#5E755F]">v{res.version}</span>
                    </div>
                    <div className="text-sm font-medium text-[#2F4534] tabular-nums">
                      {res.quantity} {ITEM_LABELS[res.itemType]}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5E755F]">
                      <span>{res.pointName}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#5E755F]" aria-hidden="true" />
                      <span>{res.shelterName}</span>
                    </div>
                    <div className="text-xs text-[#5E755F]">
                      Volunteer: {res.volunteerName} · Created {formatDateTime(res.createdAt)}
                    </div>
                    {res.issueReason && (
                      <div className="mt-1 rounded-xl bg-[#FDF6F6] px-3 py-2 text-xs text-[#A62626]">
                        Issue: {res.issueReason}
                      </div>
                    )}
                    {res.cancelReason && (
                      <div className="mt-1 text-xs text-[#5E755F]">Cancel note: {res.cancelReason}</div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => toggleDetail(res.reservationId)}
                      aria-expanded={expandedId === res.reservationId}
                      className="inline-flex min-h-[42px] items-center gap-1 rounded-full border border-[#D4DFCE] bg-[#F5F6F1] px-3.5 text-xs font-medium text-[#2F4534] hover:bg-[#EAF0E4]"
                    >
                      {expandedId === res.reservationId ? (
                        <>
                          Hide details <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Details <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                    {canPickup && (
                      <button
                        type="button"
                        disabled={busyId === res.reservationId}
                        onClick={() => runAction(res, 'pickup')}
                        className="min-h-[42px] rounded-full bg-[#2F4534] px-4 text-xs font-medium text-[#F9F2E9] hover:bg-[#3E5A44] disabled:opacity-60"
                      >
                        Mark picked up
                      </button>
                    )}
                    {canDeliver && (
                      <button
                        type="button"
                        disabled={busyId === res.reservationId}
                        onClick={() => runAction(res, 'deliver')}
                        className="min-h-[42px] rounded-full bg-[#4C7352] px-4 text-xs font-medium text-white hover:bg-[#3E5F44] disabled:opacity-60"
                      >
                        {actor.role === 'SHELTER_COORDINATOR'
                          ? 'Acknowledge delivery'
                          : 'Mark delivered'}
                      </button>
                    )}
                    {canIssue && (
                      <button
                        type="button"
                        disabled={busyId === res.reservationId}
                        onClick={() => runAction(res, 'issue')}
                        className="min-h-[42px] rounded-full border border-[#EED5A8] bg-[#FCF3E3] px-3.5 text-xs font-medium text-[#92520F] hover:bg-[#F7E8CC]"
                      >
                        Report issue
                      </button>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        disabled={busyId === res.reservationId}
                        onClick={() => runAction(res, 'cancel')}
                        className="min-h-[42px] rounded-full border border-[#D4DFCE] bg-white px-3.5 text-xs font-medium text-[#A62626] hover:bg-[#FDF6F6]"
                      >
                        Cancel & release
                      </button>
                    )}
                  </div>
                </div>

                {expandedId === res.reservationId && (
                  <div className="mt-4 border-t border-[#E6ECE2] pt-4">
                    <div className="mb-3 grid gap-2 text-xs text-[#5E755F] sm:grid-cols-3">
                      <div>
                        <span className="font-medium text-[#2F4534]">Reservation ID:</span>{' '}
                        <span className="font-mono-code">{res.reservationId}</span>
                      </div>
                      <div>
                        <span className="font-medium text-[#2F4534]">Request ID:</span>{' '}
                        <span className="font-mono-code">{res.requestId}</span>
                      </div>
                      <div>
                        <span className="font-medium text-[#2F4534]">Picked up / Delivered:</span>{' '}
                        {res.pickedUpAt ? formatDateTime(res.pickedUpAt) : 'Pending'} /{' '}
                        {res.deliveredAt ? formatDateTime(res.deliveredAt) : 'Pending'}
                      </div>
                    </div>

                    <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#5E755F]">
                      Audit timeline
                    </div>
                    {detailLoadingId === res.reservationId ? (
                      <p className="mt-2 text-xs text-[#5E755F]">Loading timeline...</p>
                    ) : (detailEvents[res.reservationId]?.length ?? 0) === 0 ? (
                      <p className="mt-2 text-xs text-[#5E755F]">No audit entries recorded yet.</p>
                    ) : (
                      <ol className="mt-2 space-y-2">
                        {detailEvents[res.reservationId].map((evt) => (
                          <li
                            key={evt.eventId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6ECE2] bg-[#FAFBF8] px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2 text-[#2F4534]">
                              <Clock className="h-3.5 w-3.5 text-[#5E755F]" aria-hidden="true" />
                              <span className="font-mono-code font-medium">{evt.action}</span>
                              {evt.reason && <span className="text-[#5E755F]">— {evt.reason}</span>}
                            </div>
                            <span className="font-mono-code text-[11px] text-[#5E755F]">
                              {evt.actorName} · {formatDateTime(evt.timestamp)}
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
