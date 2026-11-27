import type { CollectionStatus } from '../types';

const STATUS_STYLE: Record<
  CollectionStatus,
  { colorClass: string; iconClass: string }
> = {
  Pending: {
    colorClass: 'text-amber-700',
    iconClass: 'fa-regular fa-clock',
  },
  Scheduled: {
    colorClass: 'text-sky-700',
    iconClass: 'fa-regular fa-calendar-check',
  },
  'In Progress': {
    colorClass: 'text-indigo-700',
    iconClass: 'fa-solid fa-truck-fast',
  },
  Completed: {
    colorClass: 'text-emerald-700',
    iconClass: 'fa-regular fa-circle-check',
  },
  Cancelled: {
    colorClass: 'text-rose-700',
    iconClass: 'fa-solid fa-ban',
  },
};

export function StatusText({ status }: { status: CollectionStatus }) {
  const cfg = STATUS_STYLE[status] || STATUS_STYLE.Pending;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${cfg.colorClass}`}>
      <i className={cfg.iconClass} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
