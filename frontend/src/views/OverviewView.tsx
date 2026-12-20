import { ArrowUpRight, Plus, ShieldCheck } from 'lucide-react';
import { PriorityBadge, RequestStatusBadge } from '../components/StatusBadge';
import { ITEM_LABELS, formatTime } from '../lib/format';
import type { AuditEvent, DemoActor, InventoryItem, OverviewSummary, ShelterRequest } from '../types';

export type NavTab =
  | 'overview'
  | 'explore'
  | 'pickups'
  | 'inventory'
  | 'requests'
  | 'audit'
  | 'concurrency'
  | 'admin'
  | 'profile'
  | 'settings';

interface Props {
  actor: DemoActor;
  summary: OverviewSummary | null;
  inventory: InventoryItem[];
  requests: ShelterRequest[];
  events: AuditEvent[];
  onNavigate: (tab: NavTab) => void;
}

export function OverviewView({ actor, summary, inventory, requests, events, onNavigate }: Props) {
  const isVolunteer = actor.role === 'VOLUNTEER';
  const isCollectionCoord = actor.role === 'COLLECTION_COORDINATOR';
  const isShelterCoord = actor.role === 'SHELTER_COORDINATOR';
  const isAdmin = actor.role === 'ADMIN';

  const canManageInventory = isCollectionCoord || isAdmin;
  const canManageRequests = isShelterCoord || isAdmin;
  const canReserve = isVolunteer || isAdmin;

  const scopedInventory =
    isCollectionCoord && actor.scopeId
      ? inventory.filter((item) => item.pointId === actor.scopeId)
      : inventory;

  const scopedRequests =
    isShelterCoord && actor.scopeId
      ? requests.filter((r) => r.shelterId === actor.scopeId)
      : requests;

  const openRequests = scopedRequests.filter((r) => r.status === 'OPEN').slice(0, 5);
  const recentEvents = events.slice(0, 6);

  const subtitle = isShelterCoord
    ? "Track your shelter's needs, incoming allocations, and delivery updates."
    : isCollectionCoord
      ? "Monitor your hub's usable stock, reservations, and dispatch history."
      : isVolunteer
        ? 'Browse urgent winter needs and reserve pickups reliably.'
        : 'Everything hubs, shelters, and volunteers are moving—in one calm place.';

  return (
    <div className="space-y-6">
      {/* Editorial header tailored to the active role */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[30px] leading-tight font-semibold tracking-[-0.03em] text-[#2F4534] sm:text-[34px]">
            Relief Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#5E755F]">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canReserve && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#2F4534] px-5 text-sm font-medium text-[#F9F2E9] transition-colors hover:bg-[#3E5A44]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Reserve Pickup
              </button>
              <button
                type="button"
                onClick={() => onNavigate('concurrency')}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#2F4534] bg-transparent px-5 text-sm font-medium text-[#2F4534] transition-colors hover:bg-[#E4ECE0]"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Rush Test
              </button>
            </>
          )}
          {isCollectionCoord && (
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#2F4534] px-5 text-sm font-medium text-[#F9F2E9] transition-colors hover:bg-[#3E5A44]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Manage Inventory
            </button>
          )}
          {isShelterCoord && (
            <button
              type="button"
              onClick={() => onNavigate('requests')}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#2F4534] px-5 text-sm font-medium text-[#F9F2E9] transition-colors hover:bg-[#3E5A44]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Shelter Request
            </button>
          )}
        </div>
      </div>

      {/* Signature 4-card grid: 1 Hero Deep Matcha + 3 Crisp White rounded-[22px] cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Hero Card: Deep Matcha Forest Green */}
        <button
          type="button"
          onClick={() =>
            onNavigate(canManageInventory ? 'inventory' : canReserve ? 'explore' : 'requests')
          }
          className="group relative flex min-h-[158px] flex-col justify-between overflow-hidden rounded-[22px] bg-[linear-gradient(145deg,#2F4534_0%,#1D3222_100%)] p-5 text-left text-[#F9F2E9] shadow-[0_18px_40px_-20px_rgba(29,50,34,0.5)] transition-transform duration-300 hover:-translate-y-0.5"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[15px] font-medium text-[#E7EFE4]">Available Stock</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F9F2E9] text-[#2F4534] transition-transform duration-300 group-hover:scale-105">
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-[46px] leading-none font-medium tracking-[-0.04em] tabular-nums">
              {summary?.totalAvailable ?? '—'}
            </div>
            <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[#C7D7C2] tabular-nums">
              <span className="rounded border border-[#4B6B51] px-1.5 py-0.5 text-[10px]">
                {summary?.totalDamaged ?? 0}
              </span>
              damaged set aside
            </div>
          </div>
        </button>

        {/* Card 2 */}
        <button
          type="button"
          onClick={() => onNavigate(canManageRequests ? 'requests' : canReserve ? 'explore' : 'audit')}
          className="group flex min-h-[158px] flex-col justify-between rounded-[22px] border border-[#D4DFCE] bg-white p-5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-[#2F4534]/50"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[15px] font-medium text-[#2F4534]">Open Needs</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2F4534]/70 text-[#2F4534] transition-colors group-hover:bg-[#2F4534] group-hover:text-[#F9F2E9]">
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-[46px] leading-none font-medium tracking-[-0.04em] text-[#2F4534] tabular-nums">
              {summary?.totalUnallocatedDemand ?? '—'}
            </div>
            <div className="mt-2.5 text-xs text-[#5E755F] tabular-nums">
              {summary?.openRequestCount ?? 0} active shelter request(s)
            </div>
          </div>
        </button>

        {/* Card 3 */}
        <button
          type="button"
          onClick={() => onNavigate(canReserve ? 'pickups' : 'audit')}
          className="group flex min-h-[158px] flex-col justify-between rounded-[22px] border border-[#D4DFCE] bg-white p-5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-[#2F4534]/50"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[15px] font-medium text-[#2F4534]">Reserved Pickups</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2F4534]/70 text-[#2F4534] transition-colors group-hover:bg-[#2F4534] group-hover:text-[#F9F2E9]">
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-[46px] leading-none font-medium tracking-[-0.04em] text-[#2F4534] tabular-nums">
              {summary?.totalReserved ?? '—'}
            </div>
            <div className="mt-2.5 text-xs text-[#5E755F] tabular-nums">
              {summary?.activePickups ?? 0} pickup(s) in progress
            </div>
          </div>
        </button>

        {/* Card 4 */}
        <button
          type="button"
          onClick={() => onNavigate('audit')}
          className="group flex min-h-[158px] flex-col justify-between rounded-[22px] border border-[#D4DFCE] bg-white p-5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-[#2F4534]/50"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[15px] font-medium text-[#2F4534]">Delivered</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2F4534]/70 text-[#2F4534] transition-colors group-hover:bg-[#2F4534] group-hover:text-[#F9F2E9]">
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-[46px] leading-none font-medium tracking-[-0.04em] text-[#2F4534] tabular-nums">
              {summary?.deliveredCount ?? '—'}
            </div>
            <div className="mt-2.5 text-xs text-[#5E755F]">Verified in audit log</div>
          </div>
        </button>
      </div>

      {/* Main operational snapshot tailored strictly to the active role */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {!isShelterCoord && (
        <section
          className={`overflow-hidden rounded-[22px] border border-[#D4DFCE] bg-white ${
            isCollectionCoord ? 'lg:col-span-12' : 'lg:col-span-7'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#E4ECE0] px-5 py-4">
            <h2 className="text-[16px] font-semibold text-[#2F4534]">
              {isCollectionCoord && actor.scopeId ? 'Your hub inventory' : 'Collection inventory'}
            </h2>
            {canManageInventory && (
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#C9D6C3] px-3 text-xs font-medium text-[#2F4534] transition-colors hover:bg-[#E4ECE0]"
              >
                Manage <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F6EE] text-xs font-medium text-[#5E755F]">
                <tr>
                  <th className="px-5 py-3">Collection point</th>
                  <th className="px-5 py-3">Item</th>
                  <th className="px-5 py-3 text-right">Available</th>
                  <th className="px-5 py-3 text-right">Reserved</th>
                  <th className="px-5 py-3 text-right">Ver.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFE5]">
                {scopedInventory.map((item) => (
                  <tr
                    key={`${item.pointId}-${item.itemType}`}
                    className="transition-colors hover:bg-[#F9F2E9]/50"
                  >
                    <td className="px-5 py-3 font-medium text-[#2F4534]">{item.pointName}</td>
                    <td className="px-5 py-3 text-[#5E755F]">{ITEM_LABELS[item.itemType]}</td>
                    <td className="px-5 py-3 text-right font-semibold text-[#2F4534] tabular-nums">
                      {item.available}
                    </td>
                    <td className="px-5 py-3 text-right text-[#5E755F] tabular-nums">
                      {item.reserved}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-code text-xs text-[#5E755F]">
                      v{item.version}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-[#E9EFE5] sm:hidden">
            {scopedInventory.map((item) => (
              <div key={`${item.pointId}-${item.itemType}`} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-[#2F4534]">{item.pointName}</div>
                    <div className="text-xs text-[#5E755F]">{ITEM_LABELS[item.itemType]}</div>
                  </div>
                  <span className="font-mono-code text-xs text-[#5E755F]">v{item.version}</span>
                </div>
                <div className="mt-2 flex gap-4 text-xs tabular-nums">
                  <span className="font-semibold text-[#2F4534]">Available: {item.available}</span>
                  <span className="text-[#5E755F]">Reserved: {item.reserved}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
        )}

        {!isCollectionCoord && (
        <section
          className={`overflow-hidden rounded-[22px] border border-[#D4DFCE] bg-white ${
            isShelterCoord ? 'lg:col-span-12' : 'lg:col-span-5'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#E4ECE0] px-5 py-4">
            <h2 className="text-[16px] font-semibold text-[#2F4534]">
              {isShelterCoord && actor.scopeId ? 'Your shelter needs' : 'Open shelter needs'}
            </h2>
            {canManageRequests ? (
              <button
                type="button"
                onClick={() => onNavigate('requests')}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#C9D6C3] px-3 text-xs font-medium text-[#2F4534] transition-colors hover:bg-[#E4ECE0]"
              >
                Manage <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : canReserve ? (
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#C9D6C3] px-3 text-xs font-medium text-[#2F4534] transition-colors hover:bg-[#E4ECE0]"
              >
                Reserve <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className="divide-y divide-[#E9EFE5]">
            {openRequests.length === 0 ? (
              <p className="p-5 text-sm text-[#5E755F]">No open shelter requests right now.</p>
            ) : (
              openRequests.map((req) => (
                <div key={req.requestId} className="space-y-1.5 p-4 px-5 transition-colors hover:bg-[#F9F2E9]/50">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-medium text-[#2F4534]">{req.shelterName}</div>
                      <div className="text-xs text-[#5E755F]">{ITEM_LABELS[req.itemType]}</div>
                    </div>
                    <PriorityBadge priority={req.priority} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs tabular-nums">
                    <span className="font-semibold text-[#2F4534]">
                      {req.remainingUnallocated} still needed
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#5E755F]">Due {req.dueDate}</span>
                      <RequestStatusBadge status={req.status} />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
        )}
      </div>

      {/* Recent audit events */}
      <section className="overflow-hidden rounded-[22px] border border-[#D4DFCE] bg-white">
        <div className="flex items-center justify-between border-b border-[#E4ECE0] px-5 py-4">
          <h2 className="text-[16px] font-semibold text-[#2F4534]">Recent audit events</h2>
          <button
            type="button"
            onClick={() => onNavigate('audit')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#C9D6C3] px-3 text-xs font-medium text-[#2F4534] transition-colors hover:bg-[#E4ECE0]"
          >
            Full trail <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="divide-y divide-[#E9EFE5]">
          {recentEvents.length === 0 ? (
            <p className="p-5 text-sm text-[#5E755F]">No audit events visible for this role yet.</p>
          ) : (
            recentEvents.map((ev) => (
              <div
                key={ev.eventId}
                className="flex flex-col gap-1 px-5 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <span className="font-medium text-[#2F4534]">{ev.action.replaceAll('_', ' ')}</span>
                  <span className="mx-2 text-[#C9D6C3]">·</span>
                  <span className="text-[#5E755F]">{ev.reason || ev.targetEntityId}</span>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-xs text-[#5E755F]">
                  <span>{ev.actorName}</span>
                  <span className="font-mono-code">{ev.correlationId.slice(0, 12)}</span>
                  <span className="tabular-nums">{formatTime(ev.timestamp)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
