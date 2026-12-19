import { useState } from 'react';
import { Play, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import { ActionSuccessLottie } from '../components/ActionSuccessLottie';
import { api, ApiError } from '../lib/api';

interface ConcurrencyRunResult {
  kind: '50-claims' | '10-retries';
  elapsedMs: number;
  accepted: number;
  replayed: number;
  conflicts: number;
  availableAfter: number;
  reservedAfter: number;
  totalUsableAfter: number;
  invariantOk: boolean;
  sampleCorrelationIds: string[];
  uniqueReservationIds?: number;
}

interface Props {
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function ConcurrencyLabView({ onRefresh, onToast }: Props) {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ConcurrencyRunResult | null>(null);

  async function run50ConcurrentClaims() {
    setRunning(true);
    setResult(null);
    const runId = Date.now();
    try {
      // Seed exact benchmark: 10 usable blankets at pt-central, shelter needs 20.
      await api.resetDemo('admin', 'concurrency');

      const started = performance.now();
      const responses = await Promise.allSettled(
        Array.from({ length: 50 }, (_, idx) =>
          api.reserveStock(
            `vol-lab-${runId}-${idx + 1}`,
            {
              pointId: 'pt-central',
              requestId: 'req-concurrency-01',
              quantity: 1,
            },
            `lab-${runId}-req-${idx + 1}`,
          ),
        ),
      );
      const elapsedMs = Math.round(performance.now() - started);

      let accepted = 0;
      let conflicts = 0;
      const sampleCorrelationIds: string[] = [];

      for (const r of responses) {
        if (r.status === 'fulfilled') {
          if (r.value.statusCode === 201) accepted++;
          if (sampleCorrelationIds.length < 4) sampleCorrelationIds.push(r.value.correlationId);
        } else {
          if (r.reason instanceof ApiError && r.reason.statusCode === 409) {
            conflicts++;
            if (sampleCorrelationIds.length < 8) sampleCorrelationIds.push(r.reason.correlationId);
          }
        }
      }

      const invRes = await api.getInventory('admin');
      const blankets = invRes.data.inventory.find(
        (i) => i.pointId === 'pt-central' && i.itemType === 'BLANKET',
      );
      const availableAfter = blankets?.available ?? -1;
      const reservedAfter = blankets?.reserved ?? -1;
      const totalUsableAfter = blankets?.totalUsable ?? -1;
      const invariantOk =
        availableAfter >= 0 &&
        reservedAfter >= 0 &&
        availableAfter + reservedAfter === totalUsableAfter &&
        accepted <= 10;

      setResult({
        kind: '50-claims',
        elapsedMs,
        accepted,
        replayed: 0,
        conflicts,
        availableAfter,
        reservedAfter,
        totalUsableAfter,
        invariantOk,
        sampleCorrelationIds,
      });
      await onRefresh();
      onToast(`50-request test finished: ${accepted} accepted, ${conflicts} rejected cleanly.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Concurrency test failed.', 'error');
    } finally {
      setRunning(false);
    }
  }

  async function runIdempotencyBurst() {
    setRunning(true);
    setResult(null);
    const runId = Date.now();
    try {
      await api.resetDemo('admin', 'concurrency');
      const sharedKey = `idemp-burst-${runId}`;
      const started = performance.now();
      const responses = await Promise.all(
        Array.from({ length: 10 }, () =>
          api.reserveStock(
            'vol-kabir',
            { pointId: 'pt-central', requestId: 'req-concurrency-01', quantity: 3 },
            sharedKey,
          ),
        ),
      );
      const elapsedMs = Math.round(performance.now() - started);

      const accepted = responses.filter((r) => r.statusCode === 201).length;
      const replayed = responses.filter((r) => r.statusCode === 200).length;
      const uniqueIds = new Set(responses.map((r) => r.data.reservation.reservationId)).size;

      const invRes = await api.getInventory('admin');
      const blankets = invRes.data.inventory.find(
        (i) => i.pointId === 'pt-central' && i.itemType === 'BLANKET',
      );
      const availableAfter = blankets?.available ?? -1;
      const reservedAfter = blankets?.reserved ?? -1;
      const totalUsableAfter = blankets?.totalUsable ?? -1;

      setResult({
        kind: '10-retries',
        elapsedMs,
        accepted,
        replayed,
        conflicts: 0,
        availableAfter,
        reservedAfter,
        totalUsableAfter,
        uniqueReservationIds: uniqueIds,
        invariantOk: availableAfter === 7 && reservedAfter === 3 && uniqueIds === 1,
        sampleCorrelationIds: responses.slice(0, 6).map((r) => r.correlationId),
      });
      await onRefresh();
      onToast(`Idempotency burst: 1 created, ${replayed} replayed safely.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Idempotency test failed.', 'error');
    } finally {
      setRunning(false);
    }
  }

  async function restoreStandardDemo() {
    setRunning(true);
    try {
      await api.resetDemo('admin', 'standard');
      setResult(null);
      await onRefresh();
      onToast('Restored standard FrostLink demo dataset.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#2F4534]">
            Concurrency &amp; idempotency lab
          </h1>
          <p className="mt-1 text-sm text-[#5E755F]">
            Sends real simultaneous HTTP <span className="font-mono-code">POST /api/reservations</span>{' '}
            requests against the Django backend. No frontend animation or mocked counts.
          </p>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={restoreStandardDemo}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#D4DFCE] bg-white px-5 text-sm font-medium text-[#2F4534] hover:bg-[#E8EFE4] disabled:opacity-60"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Restore demo data
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-[22px] bg-[linear-gradient(145deg,#2F4534_0%,#1D3222_100%)] p-6 text-[#F9F2E9] shadow-[0_18px_40px_-20px_rgba(29,50,34,0.45)]">
          <div>
            <h2 className="text-lg font-semibold">
              Test 1: 50 simultaneous claims for 10 blankets
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#D3E0CF]">
              Resets Central Hub to <strong>10 usable blankets</strong> and fires 50 independent
              volunteer requests simultaneously. Proves <strong>0 oversold units</strong> and clean{' '}
              <span className="font-mono-code text-xs">409</span> conflict handling.
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={run50ConcurrentClaims}
            className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#F9F2E9] px-5 text-sm font-semibold text-[#2F4534] transition-colors hover:bg-white disabled:opacity-60"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {running ? 'Running live HTTP requests...' : 'Run 50-request concurrency test'}
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-[22px] border border-[#D4DFCE] bg-white p-6">
          <div>
            <h2 className="text-lg font-semibold text-[#2F4534]">
              Test 2: 10× duplicate Idempotency-Key burst
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5E755F]">
              Fires 10 identical requests for 3 blankets sharing the same{' '}
              <span className="font-mono-code text-xs">Idempotency-Key</span>. Proves retries never
              create duplicate reservations or double-deduct stock.
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={runIdempotencyBurst}
            className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[#2F4534] bg-white px-5 text-sm font-semibold text-[#2F4534] transition-colors hover:bg-[#E4ECE0] disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {running ? 'Running...' : 'Run 10× idempotency replay test'}
          </button>
        </div>
      </div>

      {result && (
        <section
          className={`rounded-[22px] border p-6 ${
            result.invariantOk
              ? 'border-[#C9D6C3] bg-white shadow-[0_14px_34px_-20px_rgba(47,69,52,0.28)]'
              : 'border-[#EAC4C4] bg-[#FDF6F6]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              {result.invariantOk ? (
                <ActionSuccessLottie stage="rush" size={52} />
              ) : (
                <XCircle className="h-6 w-6 text-[#A62626]" aria-hidden="true" />
              )}
              <h3 className="text-base font-semibold text-[#2F4534]">
                {result.invariantOk ? 'PASS — Invariant preserved' : 'FAIL — Invariant violated'}
              </h3>
            </div>
            <span className="font-mono-code text-xs text-[#4C5D67]">
              Completed in {result.elapsedMs} ms
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-[#D9E2DC] bg-white p-3">
              <div className="text-xs text-[#5F7079]">Accepted (201)</div>
              <div className="mt-1 text-xl font-semibold tabular-nums text-[#1D6E49]">
                {result.accepted}
              </div>
            </div>
            <div className="rounded-lg border border-[#D9E2DC] bg-white p-3">
              <div className="text-xs text-[#5F7079]">
                {result.kind === '10-retries' ? 'Replayed (200)' : 'Conflicts (409)'}
              </div>
              <div className="mt-1 text-xl font-semibold tabular-nums text-[#17283B]">
                {result.kind === '10-retries' ? result.replayed : result.conflicts}
              </div>
            </div>
            <div className="rounded-lg border border-[#D9E2DC] bg-white p-3">
              <div className="text-xs text-[#5F7079]">Final available</div>
              <div className="mt-1 text-xl font-semibold tabular-nums text-[#17283B]">
                {result.availableAfter}
              </div>
            </div>
            <div className="rounded-lg border border-[#D9E2DC] bg-white p-3">
              <div className="text-xs text-[#5F7079]">Final reserved</div>
              <div className="mt-1 text-xl font-semibold tabular-nums text-[#1F4E5F]">
                {result.reservedAfter}
              </div>
            </div>
          </div>

          <div className="mt-3 text-xs text-[#4C5D67]">
            Check:{' '}
            <span className="font-mono-code">
              available ({result.availableAfter}) + reserved ({result.reservedAfter}) === totalUsable (
              {result.totalUsableAfter})
            </span>
            {result.uniqueReservationIds !== undefined && (
              <>
                {' '}
                · Unique reservations created:{' '}
                <strong className="font-mono-code">{result.uniqueReservationIds}</strong>
              </>
            )}
          </div>

          <div className="mt-3 border-t border-[#D9E2DC] pt-3">
            <div className="text-[11px] font-semibold tracking-wider text-[#5F7079] uppercase">
              Sample server correlation IDs
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {result.sampleCorrelationIds.map((id) => (
                <span
                  key={id}
                  className="rounded border border-[#D9E2DC] bg-white px-2 py-0.5 font-mono-code text-xs text-[#4C5D67]"
                >
                  {id}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
