import { formatStatusLabel } from '../../utils/format';

const STATUS_STYLES: Record<string, string> = {
  // Positive / Active / Approved / Completed (Neon Lime / Mint Tinted)
  active: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-[#9EF01A] border-emerald-200 dark:border-emerald-800/50',
  completed: 'bg-green-50 dark:bg-emerald-950/40 text-[#16A34A] dark:text-[#9EF01A] border-green-200 dark:border-emerald-800/50',
  approved: 'bg-green-50 dark:bg-emerald-950/40 text-[#16A34A] dark:text-[#9EF01A] border-green-200 dark:border-emerald-800/50',
  accepted: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-[#9EF01A] border-emerald-200 dark:border-emerald-800/50',
  published: 'bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 border-blue-200 dark:border-blue-800/50',
  scheduled: 'bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 border-blue-200 dark:border-blue-800/50',
  in_progress: 'bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-300 border-blue-200 dark:border-blue-800/50',
  acknowledged: 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/50',

  // Neutral / Draft / Pending
  draft: 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-[#A19DAE] border-slate-200 dark:border-white/10',
  pending: 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-[#A19DAE] border-slate-200 dark:border-white/10',

  // Attention / Warning
  on_hold: 'bg-amber-50 dark:bg-amber-950/40 text-[#D97706] dark:text-amber-300 border-amber-200 dark:border-amber-800/50',
  pending_approval: 'bg-amber-50 dark:bg-amber-950/40 text-[#D97706] dark:text-amber-300 border-amber-200 dark:border-amber-800/50',
  pending_review: 'bg-amber-50 dark:bg-amber-950/40 text-[#D97706] dark:text-amber-300 border-amber-200 dark:border-amber-800/50',
  clarification_requested: 'bg-amber-50 dark:bg-amber-950/40 text-[#D97706] dark:text-amber-300 border-amber-200 dark:border-amber-800/50',
  corrections_needed: 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800/50',
  medium: 'bg-amber-50 dark:bg-amber-950/40 text-[#D97706] dark:text-amber-300 border-amber-200 dark:border-amber-800/50',
  low: 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-[#A19DAE] border-slate-200 dark:border-white/10',

  // Negative / Blocked / Cancelled (Muted Rose / Crimson)
  blocked: 'bg-red-50 dark:bg-rose-950/40 text-[#DC2626] dark:text-rose-300 border-red-200 dark:border-rose-800/50',
  rejected: 'bg-red-50 dark:bg-rose-950/40 text-[#DC2626] dark:text-rose-300 border-red-200 dark:border-rose-800/50',
  declined: 'bg-red-50 dark:bg-rose-950/40 text-[#DC2626] dark:text-rose-300 border-red-200 dark:border-rose-800/50',
  cancelled: 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/50',
  reversed: 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/50',
  high: 'bg-red-50 dark:bg-rose-950/40 text-[#DC2626] dark:text-rose-300 border-red-200 dark:border-rose-800/50',
  critical: 'bg-red-100 dark:bg-rose-900/50 text-[#DC2626] dark:text-rose-200 border-red-300 dark:border-rose-700/60',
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
