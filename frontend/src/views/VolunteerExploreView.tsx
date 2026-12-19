import { useState } from 'react';
import {
  AlertTriangle,
  Minus,
  Plus,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { ActionSuccessLottie } from '../components/ActionSuccessLottie';
import { PriorityBadge } from '../components/StatusBadge';
import { api, ApiError, makeIdempotencyKey } from '../lib/api';
import { ITEM_LABELS } from '../lib/format';
import type { DemoActor, InventoryItem, Reservation, ShelterRequest } from '../types';

interface Props {
  actor: DemoActor;
  inventory: InventoryItem[];
  requests: ShelterRequest[];
  onRefresh: () => Promise<void>;
  onGoToPickups: () => void;
}

export function VolunteerExploreView({
  actor,
  inventory,
  requests,
  onRefresh,
  onGoToPickups,
}: Props) {
  const canReserve = actor.role === 'VOLUNTEER' || actor.role === 'ADMIN';
  const openRequests = requests.filter((r) => r.status === 'OPEN' && r.remainingUnallocated > 0);

  const [selectedPoints, setSelectedPoints] = useState<Record<string, string>>({});
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{ reservation: Reservation; correlationId: string } | null>(
    null,
  );
  const [conflict, setConflict] = useState<{ message: string; correlationId: string } | null>(null);

  function getMatches(req: ShelterRequest) {
    return inventory.filter((i) => i.itemType === req.itemType && i.available > 0);
  }

  async function handleReserve(req: ShelterRequest, match: InventoryItem, qty: number) {
    setConfirmed(null);
    setConflict(null);
    setBusyId(req.requestId);
    const idempKey = makeIdempotencyKey('ui-res');
    try {
      const res = await api.reserveStock(
        actor.key,
        {
          pointId: match.pointId,
          requestId: req.requestId,
          quantity: qty,
          expectedStockVersion: match.version,
          expectedRequestVersion: req.version,
        },
        idempKey,
      );
      setConfirmed({ reservation: res.data.reservation, correlationId: res.correlationId });
      await onRefresh();
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409) {
        setConflict({ message: err.message, correlationId: err.correlationId });
      } else {
        setConflict({
          message: err instanceof Error ? err.message : 'Unable to complete reservation.',
          correlationId: err instanceof ApiError ? err.correlationId : 'unknown',
        });
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[#17283B]">
            Explore open winter requests
          </h1>
          <p className="text-sm text-[#4C5D67]">
            Deterministic match by item type and usable unreserved stock. Reservations commit atomically on the server.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setConflict(null);
            onRefresh();
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#D9E2DC] bg-white px-3.5 text-sm font-medium text-[#17283B] hover:bg-[#EEF2EF]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh availability
        </button>
      </div>

      {!canReserve && (
        <div className="flex items-start gap-2.5 rounded-[10px] border border-[#C5DCE3] bg-[#E8F1F4] p-3.5 text-sm text-[#1F4E5F]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Switch to <strong>Volunteer</strong> (e.g. Asha or Kabir) or <strong>Admin</strong> to
            reserve a pickup.
          </span>
        </div>
      )}

      {/* Confirmation state with Lottie animation */}
      {confirmed && (
        <div className="rounded-[20px] border border-[#C9D6C3] bg-white p-5 shadow-[0_14px_34px_-20px_rgba(47,69,52,0.3)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <ActionSuccessLottie stage="reserved" size={56} />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#2F4534]">
                  Reservation confirmed —{' '}
                  <span className="font-mono-code">{confirmed.reservation.referenceCode}</span>
                </div>
                <p className="text-sm text-[#4C7352]">
                  {confirmed.reservation.quantity} {ITEM_LABELS[confirmed.reservation.itemType]} reserved
                  from <strong>{confirmed.reservation.pointName}</strong> for{' '}
                  <strong>{confirmed.reservation.shelterName}</strong>.
                </p>
                <div className="font-mono-code text-xs text-[#5E755F]">
                  Status: RESERVED · Correlation ID: {confirmed.correlationId}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToPickups}
              className="min-h-[44px] shrink-0 rounded-full bg-[#2F4534] px-5 text-sm font-medium text-[#F9F2E9] hover:bg-[#3E5A44]"
            >
              View pickup
            </button>
          </div>
        </div>
      )}

      {/* Conflict state (409) */}
      {conflict && (
        <div className="rounded-[10px] border border-[#EAC4C4] bg-[#FBECEC] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#A62626]" aria-hidden="true" />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#17283B]">
                  Stock or demand just changed
                </div>
                <p className="text-sm text-[#A62626]">{conflict.message}</p>
                <div className="font-mono-code text-xs text-[#4C5D67]">
                  No stock was deducted by your failed request · Correlation ID: {conflict.correlationId}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setConflict(null);
                onRefresh();
              }}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#A62626] bg-white px-4 text-sm font-medium text-[#A62626] hover:bg-[#FDF6F6]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh availability
            </button>
          </div>
        </div>
      )}

      {openRequests.length === 0 ? (
        <div className="rounded-[10px] border border-[#D9E2DC] bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#17283B]">No open shelter needs right now</p>
          <p className="mt-1 text-xs text-[#5F7079]">
            All requests are currently allocated, fulfilled, or closed.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {openRequests.map((req) => {
            const matches = getMatches(req);
            const activePointId = selectedPoints[req.requestId] ?? matches[0]?.pointId ?? '';
            const activeMatch = matches.find((m) => m.pointId === activePointId) ?? matches[0];
            const maxAllowed = activeMatch
              ? Math.min(activeMatch.available, req.remainingUnallocated)
              : 1;
            const qty = Math.min(Math.max(1, quantities[req.requestId] ?? 1), Math.max(1, maxAllowed));

            return (
              <article
                key={req.requestId}
                className="flex flex-col justify-between rounded-[10px] border border-[#D9E2DC] bg-white p-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold tracking-wider text-[#5F7079] uppercase">
                        Shelter need
                      </div>
                      <h2 className="mt-0.5 text-base font-semibold text-[#17283B]">
                        {ITEM_LABELS[req.itemType]}
                      </h2>
                      <div className="text-sm text-[#4C5D67]">{req.shelterName}</div>
                    </div>
                    <PriorityBadge priority={req.priority} />
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-[#4C5D67]">
                    <span className="font-semibold text-[#17283B]">
                      {req.remainingUnallocated} still needed
                    </span>
                    <span>Due {req.dueDate}</span>
                    <span className="font-mono-code">v{req.version}</span>
                  </div>

                  {matches.length === 0 ? (
                    <div className="rounded-lg border border-[#D9E2DC] bg-[#F5F7F5] p-3 text-xs text-[#5F7079]">
                      No collection point currently has usable {ITEM_LABELS[req.itemType].toLowerCase()}{' '}
                      in stock.
                    </div>
                  ) : (
                    <div className="space-y-3 border-t border-[#EEF2EF] pt-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#4C5D67]">
                          Collection point source
                        </label>
                        <select
                          value={activeMatch.pointId}
                          onChange={(e) =>
                            setSelectedPoints((prev) => ({
                              ...prev,
                              [req.requestId]: e.target.value,
                            }))
                          }
                          className="min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-white px-3 text-sm"
                        >
                          {matches.map((m) => (
                            <option key={m.pointId} value={m.pointId}>
                              {m.pointName} — {m.available} available (v{m.version})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-[#17283B]">Quantity</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() =>
                              setQuantities((prev) => ({
                                ...prev,
                                [req.requestId]: Math.max(1, qty - 1),
                              }))
                            }
                            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#D9E2DC] bg-white text-[#17283B] hover:bg-[#EEF2EF]"
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span className="w-10 text-center text-base font-semibold tabular-nums text-[#17283B]">
                            {qty}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() =>
                              setQuantities((prev) => ({
                                ...prev,
                                [req.requestId]: Math.min(maxAllowed, qty + 1),
                              }))
                            }
                            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#D9E2DC] bg-white text-[#17283B] hover:bg-[#EEF2EF]"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {matches.length > 0 && (
                  <button
                    type="button"
                    disabled={!canReserve || busyId === req.requestId}
                    onClick={() => handleReserve(req, activeMatch, qty)}
                    className="mt-4 min-h-[44px] w-full rounded-full bg-[#2F4534] px-4 text-sm font-medium text-[#F9F2E9] transition-colors hover:bg-[#3E5A44] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyId === req.requestId
                      ? 'Committing transaction...'
                      : `Reserve ${qty} pickup`}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
