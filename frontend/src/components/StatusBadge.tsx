import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpCircle,
  Ban,
  BookmarkCheck,
  CheckCircle2,
  CircleDot,
  MinusCircle,
  PackageCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import type { Priority, RequestStatus, ReservationStatus } from '../types';

export function ReservationBadge({ status }: { status: ReservationStatus }) {
  const config: Record<
    ReservationStatus,
    { label: string; className: string; Icon: typeof CircleDot }
  > = {
    RESERVED: {
      label: 'Reserved',
      className: 'bg-[#E8F1F4] text-[#1F4E5F] border-[#C5DCE3]',
      Icon: BookmarkCheck,
    },
    PICKED_UP: {
      label: 'Picked up',
      className: 'bg-[#FCF3E3] text-[#92520F] border-[#EED5A8]',
      Icon: Truck,
    },
    DELIVERED: {
      label: 'Delivered',
      className: 'bg-[#E9F5EF] text-[#1D6E49] border-[#BFE2D1]',
      Icon: PackageCheck,
    },
    CANCELLED: {
      label: 'Cancelled',
      className: 'bg-[#EEF2EF] text-[#4C5D67] border-[#D9E2DC]',
      Icon: Ban,
    },
    ISSUE_REPORTED: {
      label: 'Issue reported',
      className: 'bg-[#FBECEC] text-[#A62626] border-[#EAC4C4]',
      Icon: AlertTriangle,
    },
  };
  const { label, className, Icon } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const config: Record<Priority, { label: string; className: string; Icon: typeof CircleDot }> = {
    CRITICAL: {
      label: 'Critical',
      className: 'bg-[#FBECEC] text-[#A62626] border-[#EAC4C4]',
      Icon: AlertOctagon,
    },
    HIGH: {
      label: 'High',
      className: 'bg-[#FCF3E3] text-[#92520F] border-[#EED5A8]',
      Icon: ArrowUpCircle,
    },
    NORMAL: {
      label: 'Normal',
      className: 'bg-[#EEF2EF] text-[#4C5D67] border-[#D9E2DC]',
      Icon: MinusCircle,
    },
  };
  const { label, className, Icon } = config[priority];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const config: Record<
    RequestStatus,
    { label: string; className: string; Icon: typeof CircleDot }
  > = {
    OPEN: {
      label: 'Open',
      className: 'bg-[#E8F1F4] text-[#1F4E5F] border-[#C5DCE3]',
      Icon: CircleDot,
    },
    FULFILLED: {
      label: 'Fulfilled',
      className: 'bg-[#E9F5EF] text-[#1D6E49] border-[#BFE2D1]',
      Icon: CheckCircle2,
    },
    CLOSED: {
      label: 'Closed',
      className: 'bg-[#EEF2EF] text-[#4C5D67] border-[#D9E2DC]',
      Icon: XCircle,
    },
  };
  const { label, className, Icon } = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}
