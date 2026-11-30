import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export function Card({
  children,
  className = '',
  padding = 'p-5',
}: {
  children: React.ReactNode;
  className?: string;
  padding?: string;
}) {
  return (
    <div
      className={`rounded-3xl border border-[#E5E7EB] dark:border-[#262232] bg-white dark:bg-[#181524] text-[#111827] dark:text-white shadow-xl transition-all duration-150 ${padding} ${className}`}
    >
      {children}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  subtext,
  icon,
  accentColor = 'bg-blue-50 text-[#2563EB]',
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  accentColor?: string;
}) {
  return (
    <Card className="transition-all hover:border-[#9EF01A]/40 hover:shadow-2xl">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#6B7280] dark:text-[#8E8A9C] uppercase">{label}</p>
          <p className="mt-2 text-2xl font-black tracking-tight text-[#111827] dark:text-white font-mono">{value}</p>
          {subtext && <p className="mt-1 text-xs text-[#6B7280] dark:text-[#A19DAE]">{subtext}</p>}
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${accentColor}`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/80 dark:bg-[#262232] ${className}`} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5E7EB] bg-white/70 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-[#6B7280]">
        {icon}
      </div>
      <h3 className="mt-4 text-sm font-semibold text-[#111827]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[#6B7280]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function AlertBanner({
  type = 'error',
  message,
  onClose,
}: {
  type?: 'error' | 'success' | 'info';
  message: string;
  onClose?: () => void;
}) {
  const styles = {
    error: 'border-red-200 bg-red-50 text-[#DC2626]',
    success: 'border-green-200 bg-green-50 text-[#16A34A]',
    info: 'border-blue-200 bg-blue-50 text-[#2563EB]',
  }[type];

  const Icon = type === 'error' ? AlertCircle : type === 'success' ? CheckCircle2 : Info;

  return (
    <div className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${styles}`}>
      <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
