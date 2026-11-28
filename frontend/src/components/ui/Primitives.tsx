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
      className={`rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.04)] ${padding} ${className}`}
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
    <Card className="transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#6B7280] uppercase">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#111827]">{value}</p>
          {subtext && <p className="mt-1 text-xs text-[#6B7280]">{subtext}</p>}
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accentColor}`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`} />;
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
