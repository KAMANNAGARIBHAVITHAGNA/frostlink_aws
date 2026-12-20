import { useState, type FormEvent } from 'react';
import { AlertTriangle, Plus, ShieldAlert } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { ITEM_LABELS, formatDateTime } from '../lib/format';
import type { CollectionPoint, DemoActor, InventoryItem, ItemType } from '../types';

interface Props {
  actor: DemoActor;
  points: CollectionPoint[];
  inventory: InventoryItem[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function InventoryView({ actor, points, inventory, onRefresh, onToast }: Props) {
  const canEdit = actor.role === 'COLLECTION_COORDINATOR' || actor.role === 'ADMIN';
  const availablePoints =
    actor.role === 'COLLECTION_COORDINATOR' && actor.scopeId
      ? points.filter((p) => p.pointId === actor.scopeId)
      : points;
  const [selectedPointId, setSelectedPointId] = useState(
    (actor.role === 'COLLECTION_COORDINATOR' && actor.scopeId) ||
      availablePoints[0]?.pointId ||
      points[0]?.pointId ||
      'pt-central',
  );
  const [itemType, setItemType] = useState<ItemType>('BLANKET');
  const [movementType, setMovementType] = useState<'DONATION_ADDED' | 'ADJUSTMENT' | 'QUARANTINE'>(
    'DONATION_ADDED',
  );
  const [direction, setDirection] = useState<'ADD' | 'REMOVE'>('ADD');
  const [quantity, setQuantity] = useState('5');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newPointName, setNewPointName] = useState('');
  const [newPointAddr, setNewPointAddr] = useState('');
  const [showNewPoint, setShowNewPoint] = useState(false);

  async function handleMovement(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      setError('Quantity must be a positive whole number.');
      return;
    }
    setSaving(true);
    try {
      await api.recordStockMovement(actor.key, selectedPointId, {
        itemType,
        movementType,
        quantity: qty,
        direction: movementType === 'ADJUSTMENT' ? direction : undefined,
        reason: reason.trim() || undefined,
      });
      setReason('');
      await onRefresh();
      onToast(`${movementType.replaceAll('_', ' ')} committed (${qty} ${ITEM_LABELS[itemType]}).`);
    } catch (err) {
      const msg = err instanceof ApiError ? `${err.message} (${err.correlationId})` : 'Update failed.';
      setError(msg);
      onToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreatePoint(e: FormEvent) {
    e.preventDefault();
    if (!newPointName.trim() || !newPointAddr.trim()) return;
    setSaving(true);
    try {
      const res = await api.createPoint(actor.key, {
        name: newPointName.trim(),
        address: newPointAddr.trim(),
      });
      setSelectedPointId(res.data.point.pointId);
      setNewPointName('');
      setNewPointAddr('');
      setShowNewPoint(false);
      await onRefresh();
      onToast(`Created collection point "${res.data.point.name}".`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to create collection point.';
      onToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#2F4534]">
            Collection inventory
          </h1>
          <p className="mt-1 text-sm text-[#5E755F]">
            Every stock addition, adjustment, and quarantine creates an immutable audit event.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowNewPoint((v) => !v)}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#2F4534] bg-white px-5 text-sm font-medium text-[#2F4534] hover:bg-[#E4ECE0]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add collection point
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="flex items-start gap-2.5 rounded-[18px] border border-[#C9D6C3] bg-[#E8EFE4] p-4 text-sm text-[#2F4534]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Viewing in read-only mode as <strong>{actor.displayName}</strong>. Switch to{' '}
            <strong>Collection Coordinator</strong> or <strong>Admin</strong> to record stock movements.
          </span>
        </div>
      )}

      {showNewPoint && canEdit && (
        <form
          onSubmit={handleCreatePoint}
          className="grid grid-cols-1 gap-3 rounded-[22px] border border-[#D4DFCE] bg-white p-5 sm:grid-cols-3"
        >
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#5E755F]">Point name</label>
            <input
              required
              value={newPointName}
              onChange={(e) => setNewPointName(e.target.value)}
              placeholder="e.g. Westside Hub"
              className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#5E755F]">Address / area</label>
            <input
              required
              value={newPointAddr}
              onChange={(e) => setNewPointAddr(e.target.value)}
              placeholder="Street & sector"
              className="min-h-[44px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] flex-1 rounded-full bg-[#2F4534] px-5 text-sm font-medium text-[#F9F2E9] transition-colors hover:bg-[#3E5A44] disabled:opacity-60"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowNewPoint(false)}
              className="min-h-[44px] rounded-full border border-[#C9D6C3] bg-white px-5 text-sm font-medium text-[#2F4534] transition-colors hover:bg-[#E8EFE4]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {canEdit && (
        <form
          onSubmit={handleMovement}
          className="space-y-4 rounded-[10px] border border-[#D9E2DC] bg-white p-4"
        >
          <h2 className="text-[15px] font-semibold text-[#17283B]">Record stock movement</h2>
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-[#EAC4C4] bg-[#FBECEC] p-3 text-sm text-[#A62626]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#4C5D67]">Collection point</label>
              <select
                value={selectedPointId}
                onChange={(e) => setSelectedPointId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-white px-3 text-sm"
              >
                {availablePoints.map((p) => (
                  <option key={p.pointId} value={p.pointId}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#4C5D67]">Item</label>
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as ItemType)}
                className="min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-white px-3 text-sm"
              >
                {(Object.keys(ITEM_LABELS) as ItemType[]).map((k) => (
                  <option key={k} value={k}>
                    {ITEM_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#4C5D67]">Movement</label>
              <select
                value={movementType}
                onChange={(e) =>
                  setMovementType(e.target.value as 'DONATION_ADDED' | 'ADJUSTMENT' | 'QUARANTINE')
                }
                className="min-h-[44px] w-full rounded-lg border border-[#D9E2DC] bg-white px-3 text-sm"
              >
                <option value="DONATION_ADDED">Donation received</option>
                <option value="QUARANTINE">Quarantine damaged</option>
                <option value="ADJUSTMENT">Adjustment</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#4C5D67]">
                Quantity {movementType === 'ADJUSTMENT' ? '(direction below)' : ''}
              </label>
              <div className="flex gap-2">
                {movementType === 'ADJUSTMENT' && (
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as 'ADD' | 'REMOVE')}
                    className="min-h-[44px] rounded-lg border border-[#D9E2DC] bg-white px-2 text-sm"
                  >
                    <option value="ADD">+</option>
                    <option value="REMOVE">-</option>
                  </select>
                )}
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-[#D9E2DC] px-3 text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] w-full rounded-full bg-[#2F4534] px-5 text-sm font-medium text-[#F9F2E9] transition-colors hover:bg-[#3E5A44] disabled:opacity-60"
              >
                {saving ? 'Committing...' : 'Record movement'}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#4C5D67]">
              Notes / condition reason (optional)
            </label>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Verified dry wool blankets received at morning drop"
              className="min-h-[44px] w-full rounded-lg border border-[#D9E2DC] px-3 text-sm"
            />
          </div>
        </form>
      )}

      {/* Inventory table */}
      <section className="overflow-hidden rounded-[22px] border border-[#D4DFCE] bg-white">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F4F6EE] text-xs font-medium text-[#5E755F]">
              <tr>
                <th className="px-4 py-2.5">Collection point</th>
                <th className="px-4 py-2.5">Item</th>
                <th className="px-4 py-2.5 text-right">Total usable</th>
                <th className="px-4 py-2.5 text-right">Available</th>
                <th className="px-4 py-2.5 text-right">Reserved</th>
                <th className="px-4 py-2.5 text-right">Damaged</th>
                <th className="px-4 py-2.5">Invariant</th>
                <th className="px-4 py-2.5">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D9E2DC]">
              {inventory.map((inv) => {
                const valid = inv.available + inv.reserved === inv.totalUsable;
                return (
                  <tr key={`${inv.pointId}-${inv.itemType}`} className="hover:bg-[#F5F7F5]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#17283B]">{inv.pointName}</div>
                      <div className="text-xs text-[#5F7079]">{inv.conditionNote}</div>
                    </td>
                    <td className="px-4 py-3 text-[#4C5D67]">{ITEM_LABELS[inv.itemType]}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#4C5D67]">
                      {inv.totalUsable}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#17283B]">
                      {inv.available}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#1F4E5F]">
                      {inv.reserved}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#A62626]">
                      {inv.damaged}
                    </td>
                    <td className="px-4 py-3 font-mono-code text-xs text-[#1D6E49]">
                      {valid ? `OK v${inv.version}` : 'CHECK'}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-[#5F7079]">
                      {formatDateTime(inv.updatedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-[#D9E2DC] md:hidden">
          {inventory.map((inv) => (
            <div key={`${inv.pointId}-${inv.itemType}`} className="space-y-2 p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-medium text-[#17283B]">{inv.pointName}</div>
                  <div className="text-xs text-[#5F7079]">{ITEM_LABELS[inv.itemType]}</div>
                </div>
                <span className="font-mono-code text-xs text-[#1D6E49]">v{inv.version}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#F5F7F5] p-2.5 text-center text-xs tabular-nums">
                <div>
                  <div className="text-[#5F7079]">Available</div>
                  <div className="font-semibold text-[#17283B]">{inv.available}</div>
                </div>
                <div>
                  <div className="text-[#5F7079]">Reserved</div>
                  <div className="font-semibold text-[#1F4E5F]">{inv.reserved}</div>
                </div>
                <div>
                  <div className="text-[#5F7079]">Damaged</div>
                  <div className="font-semibold text-[#A62626]">{inv.damaged}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
