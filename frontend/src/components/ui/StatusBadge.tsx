import { formatStatusLabel } from '../../utils/format';

const STATUS_STYLES: Record<string, string> = {
  // Positive / Active / Approved / Completed
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-green-50 text-[#16A34A] border-green-200',
  approved: 'bg-green-50 text-[#16A34A] border-green-200',
  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  published: 'bg-blue-50 text-[#2563EB] border-blue-200',
  scheduled: 'bg-blue-50 text-[#2563EB] border-blue-200',
  in_progress: 'bg-blue-50 text-[#2563EB] border-blue-200',
  acknowledged: 'bg-sky-50 text-sky-700 border-sky-200',

  // Neutral / Draft / Pending
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  pending: 'bg-slate-100 text-slate-700 border-slate-200',

  // Attention / Warning
  on_hold: 'bg-amber-50 text-[#D97706] border-amber-200',
  pending_approval: 'bg-amber-50 text-[#D97706] border-amber-200',
  pending_review: 'bg-amber-50 text-[#D97706] border-amber-200',
  clarification_requested: 'bg-amber-50 text-[#D97706] border-amber-200',
  corrections_needed: 'bg-orange-50 text-orange-700 border-orange-200',
  medium: 'bg-amber-50 text-[#D97706] border-amber-200',
  low: 'bg-slate-100 text-slate-600 border-slate-200',

  // Negative / Blocked / Cancelled
  blocked: 'bg-red-50 text-[#DC2626] border-red-200',
  rejected: 'bg-red-50 text-[#DC2626] border-red-200',
  declined: 'bg-red-50 text-[#DC2626] border-red-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  reversed: 'bg-purple-50 text-purple-700 border-purple-200',
  high: 'bg-red-50 text-[#DC2626] border-red-200',
  critical: 'bg-red-100 text-[#DC2626] border-red-300',
};

export function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const style = STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {formatStatusLabel(status)}
    </span>
  );
}
