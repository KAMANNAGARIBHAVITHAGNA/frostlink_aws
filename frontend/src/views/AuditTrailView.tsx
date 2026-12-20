import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatDateTime } from '../lib/format';
import type { AuditEvent } from '../types';

const PAGE_SIZE = 10;

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : part))
    .join(' ');
}

export function AuditTrailView({ events }: { events: AuditEvent[] }) {
  const [filter, setFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const entityOptions = useMemo(
    () => Array.from(new Set(events.map((e) => e.targetEntityType).filter(Boolean))).sort(),
    [events],
  );
  const actionOptions = useMemo(
    () => Array.from(new Set(events.map((e) => e.action).filter(Boolean))).sort(),
    [events],
  );
  const roleOptions = useMemo(
    () => Array.from(new Set(events.map((e) => e.actorRole).filter(Boolean))).sort(),
    [events],
  );

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return events.filter((e) => {
      if (entityFilter !== 'ALL' && e.targetEntityType !== entityFilter) return false;
      if (actionFilter !== 'ALL' && e.action !== actionFilter) return false;
      if (roleFilter !== 'ALL' && e.actorRole !== roleFilter) return false;
      if (!q) return true;
      return (
        e.action.toLowerCase().includes(q) ||
        e.actorName.toLowerCase().includes(q) ||
        e.actorRole.toLowerCase().includes(q) ||
        e.correlationId.toLowerCase().includes(q) ||
        e.targetEntityId.toLowerCase().includes(q) ||
        e.targetEntityType.toLowerCase().includes(q) ||
        (e.reason ?? '').toLowerCase().includes(q)
      );
    });
  }, [events, filter, entityFilter, actionFilter, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [filter, entityFilter, actionFilter, roleFilter]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const startIndex = (page - 1) * PAGE_SIZE;
  const pageEvents = filtered.slice(startIndex, startIndex + PAGE_SIZE);
  const showingStart = filtered.length === 0 ? 0 : startIndex + 1;
  const showingEnd = Math.min(filtered.length, startIndex + PAGE_SIZE);
  const hasActiveFilters =
    Boolean(filter.trim()) ||
    entityFilter !== 'ALL' ||
    actionFilter !== 'ALL' ||
    roleFilter !== 'ALL';

  function resetFilters() {
    setFilter('');
    setEntityFilter('ALL');
    setActionFilter('ALL');
    setRoleFilter('ALL');
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#2F4534]">Audit trail</h1>
          <p className="mt-1 text-sm text-[#5E755F]">
            Trace every accepted state transition by actor, version delta, quantity delta, and correlation ID.
          </p>
        </div>
        <div className="text-xs font-medium text-[#5E755F] tabular-nums">
          {filtered.length} matching {filtered.length === 1 ? 'event' : 'events'}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Search action, actor, ID, reason, or correlation ID..."
          aria-label="Filter audit events"
          className="min-h-[42px] w-full rounded-full border border-[#D4DFCE] bg-white px-4 text-sm text-[#2F4534] placeholder:text-[#5E755F]/70 lg:flex-1"
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            aria-label="Filter by entity type"
            className="min-h-[42px] rounded-full border border-[#D4DFCE] bg-white px-4 text-xs font-medium text-[#2F4534]"
          >
            <option value="ALL">All entities</option>
            {entityOptions.map((opt) => (
              <option key={opt} value={opt}>
                {formatLabel(opt)}
              </option>
            ))}
          </select>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            aria-label="Filter by action"
            className="min-h-[42px] rounded-full border border-[#D4DFCE] bg-white px-4 text-xs font-medium text-[#2F4534]"
          >
            <option value="ALL">All actions</option>
            {actionOptions.map((opt) => (
              <option key={opt} value={opt}>
                {formatLabel(opt)}
              </option>
            ))}
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            aria-label="Filter by actor role"
            className="min-h-[42px] rounded-full border border-[#D4DFCE] bg-white px-4 text-xs font-medium text-[#2F4534]"
          >
            <option value="ALL">All roles</option>
            {roleOptions.map((opt) => (
              <option key={opt} value={opt}>
                {formatLabel(opt)}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-full border border-[#C9D6C3] bg-white px-4 text-xs font-medium text-[#2F4534] hover:bg-[#E8EFE4]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      <section className="overflow-hidden rounded-[22px] border border-[#D4DFCE] bg-white">
        {pageEvents.length === 0 ? (
          <p className="p-6 text-center text-sm text-[#5E755F]">No matching audit records found.</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F6EE] font-medium text-[#5E755F]">
                  <tr>
                    <th className="px-4 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Action</th>
                    <th className="px-4 py-2.5">Entity</th>
                    <th className="px-4 py-2.5">Actor</th>
                    <th className="px-4 py-2.5">Detail</th>
                    <th className="px-4 py-2.5 text-right">Delta</th>
                    <th className="px-4 py-2.5">Correlation ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9E2DC]">
                  {pageEvents.map((ev) => (
                    <tr key={ev.eventId} className="hover:bg-[#F5F7F5]">
                      <td className="px-4 py-2.5 whitespace-nowrap tabular-nums text-[#5F7079]">
                        {formatDateTime(ev.timestamp)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#17283B]">
                        {formatLabel(ev.action)}
                      </td>
                      <td className="px-4 py-2.5 text-[#5E755F]">
                        {formatLabel(ev.targetEntityType)}
                      </td>
                      <td className="px-4 py-2.5 text-[#4C5D67]">{ev.actorName}</td>
                      <td className="px-4 py-2.5 text-[#4C5D67]">{ev.reason || ev.newState}</td>
                      <td className="px-4 py-2.5 text-right font-mono-code text-[#17283B]">
                        {ev.quantityDelta !== undefined
                          ? ev.quantityDelta > 0
                            ? `+${ev.quantityDelta}`
                            : String(ev.quantityDelta)
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5 font-mono-code text-[#5F7079]">
                        {ev.correlationId}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-[#D9E2DC] md:hidden">
              {pageEvents.map((ev) => (
                <div key={ev.eventId} className="space-y-1 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[#17283B]">
                      {formatLabel(ev.action)}
                    </span>
                    <span className="tabular-nums text-[#5F7079]">{formatDateTime(ev.timestamp)}</span>
                  </div>
                  <div className="text-[#4C5D67]">{ev.reason || ev.newState}</div>
                  <div className="flex flex-wrap justify-between gap-2 pt-1 text-[#5F7079]">
                    <span>
                      {ev.actorName} · {formatLabel(ev.targetEntityType)}
                    </span>
                    <span className="font-mono-code">{ev.correlationId}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination bar */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E6ECE2] bg-[#F9FBF7] px-4 py-3 text-xs text-[#5E755F] sm:flex-row">
              <div className="tabular-nums">
                Showing <span className="font-semibold text-[#2F4534]">{showingStart}–{showingEnd}</span> of{' '}
                <span className="font-semibold text-[#2F4534]">{filtered.length}</span> events · Page{' '}
                <span className="font-semibold text-[#2F4534]">{page}</span> of{' '}
                <span className="font-semibold text-[#2F4534]">{totalPages}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#C9D6C3] bg-white px-3.5 font-medium text-[#2F4534] transition-colors hover:bg-[#E8EFE4] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#2F4534] px-3.5 font-medium text-[#F9F2E9] transition-colors hover:bg-[#3E5A44] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next 10
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
