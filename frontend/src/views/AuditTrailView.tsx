import { useState } from 'react';
import { formatDateTime } from '../lib/format';
import type { AuditEvent } from '../types';

export function AuditTrailView({ events }: { events: AuditEvent[] }) {
  const [filter, setFilter] = useState('');
  const q = filter.trim().toLowerCase();
  const visible = q
    ? events.filter(
        (e) =>
          e.action.toLowerCase().includes(q) ||
          e.actorName.toLowerCase().includes(q) ||
          e.correlationId.toLowerCase().includes(q) ||
          e.targetEntityId.toLowerCase().includes(q) ||
          (e.reason ?? '').toLowerCase().includes(q),
      )
    : events;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#2F4534]">Audit trail</h1>
          <p className="mt-1 text-sm text-[#5E755F]">
            Trace every accepted state transition by actor, version delta, quantity delta, and correlation ID.
          </p>
        </div>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by action, actor, or correlation ID..."
          aria-label="Filter audit events"
          className="min-h-[42px] w-full rounded-full border border-[#D4DFCE] bg-white px-4 text-sm text-[#2F4534] placeholder:text-[#5E755F]/70 sm:w-80"
        />
      </div>

      <section className="overflow-hidden rounded-[22px] border border-[#D4DFCE] bg-white">
        {visible.length === 0 ? (
          <p className="p-6 text-center text-sm text-[#5E755F]">No matching audit records found.</p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F6EE] font-medium text-[#5E755F]">
                  <tr>
                    <th className="px-4 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Action</th>
                    <th className="px-4 py-2.5">Actor</th>
                    <th className="px-4 py-2.5">Detail</th>
                    <th className="px-4 py-2.5 text-right">Delta</th>
                    <th className="px-4 py-2.5">Correlation ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9E2DC]">
                  {visible.map((ev) => (
                    <tr key={ev.eventId} className="hover:bg-[#F5F7F5]">
                      <td className="px-4 py-2.5 whitespace-nowrap tabular-nums text-[#5F7079]">
                        {formatDateTime(ev.timestamp)}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#17283B]">
                        {ev.action.replaceAll('_', ' ')}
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
              {visible.map((ev) => (
                <div key={ev.eventId} className="space-y-1 p-4 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[#17283B]">
                      {ev.action.replaceAll('_', ' ')}
                    </span>
                    <span className="tabular-nums text-[#5F7079]">{formatDateTime(ev.timestamp)}</span>
                  </div>
                  <div className="text-[#4C5D67]">{ev.reason || ev.newState}</div>
                  <div className="flex flex-wrap justify-between gap-2 pt-1 text-[#5F7079]">
                    <span>{ev.actorName}</span>
                    <span className="font-mono-code">{ev.correlationId}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
