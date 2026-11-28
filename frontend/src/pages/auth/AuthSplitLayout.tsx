import React from 'react';
import { Activity, CheckCircle2, GitBranch, ShieldCheck } from 'lucide-react';
import { RippleLogo } from '../../components/ui/RippleLogo';

export function AuthSplitLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left Form Panel */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16 xl:px-24 bg-white">
        <div>
          <RippleLogo />
        </div>

        <div className="mx-auto w-full max-w-md py-10">
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight text-[#111827]">{title}</h1>
            <p className="mt-2 text-sm text-[#6B7280]">{subtitle}</p>
          </div>
          {children}
        </div>

        <div className="flex items-center justify-between text-xs text-[#6B7280] border-t border-[#E5E7EB] pt-5">
          <span>RippleOps Enterprise Platform</span>
          <span>INNOVEDAM 2026 · PS-02</span>
        </div>
      </div>

      {/* Right Visual Green Panel */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#14532D] p-12 text-white">
        {/* Subtle grid & ripple SVG pattern */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="auth-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#84CC16" strokeWidth="0.6" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#auth-grid)" />
          <circle cx="82%" cy="18%" r="180" fill="none" stroke="#84CC16" strokeWidth="1.2" />
          <circle cx="82%" cy="18%" r="120" fill="none" stroke="#A3E635" strokeWidth="1" />
          <circle cx="15%" cy="85%" r="150" fill="none" stroke="#84CC16" strokeWidth="1" />
        </svg>

        <div className="relative z-10 flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 w-fit backdrop-blur-sm">
          <span className="h-2 w-2 rounded-full bg-[#84CC16]" />
          <span className="text-xs font-medium tracking-wide text-lime-100">
            Deterministic Decision-Impact Engine
          </span>
        </div>

        {/* Product Visual Card */}
        <div className="relative z-10 my-auto space-y-5">
          <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-md shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#84CC16] text-[#172554]">
                  <GitBranch className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Ripple Cascade Preview</p>
                  <p className="text-xs text-emerald-200">Deterministic Dependency Traversal</p>
                </div>
              </div>
              <span className="rounded-full bg-[#84CC16]/20 px-2.5 py-1 text-[11px] font-semibold text-[#BEF264]">
                Live Graph
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white/10 p-3.5">
                <p className="text-[11px] text-emerald-200">Source Decision</p>
                <p className="mt-1 text-sm font-bold text-white">Core API v3</p>
                <p className="mt-1 text-[11px] text-[#BEF264]">Approved</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3.5">
                <p className="text-[11px] text-emerald-200">Direct Impact</p>
                <p className="mt-1 text-xl font-bold text-white">4 Nodes</p>
                <p className="mt-0.5 text-[11px] text-emerald-100">Depth 1</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3.5">
                <p className="text-[11px] text-emerald-200">Indirect Ripple</p>
                <p className="mt-1 text-xl font-bold text-white">11 Nodes</p>
                <p className="mt-0.5 text-[11px] text-emerald-100">Depth 2–4</p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {[
                { label: 'Work Assignment Execution', pct: '92%', status: 'On Track' },
                { label: 'Cross-Department Alignment', pct: '100%', status: 'Verified' },
              ].map((row) => (
                <div key={row.label} className="rounded-xl bg-black/20 px-3.5 py-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-emerald-100">{row.label}</span>
                    <span className="font-semibold text-[#BEF264]">{row.pct} · {row.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3">
              <ShieldCheck className="h-4 w-4 text-[#84CC16] shrink-0" />
              <span className="text-xs font-medium text-emerald-100">RBAC Enforced</span>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3">
              <Activity className="h-4 w-4 text-[#84CC16] shrink-0" />
              <span className="text-xs font-medium text-emerald-100">Full Audit Trail</span>
            </div>
            <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-3">
              <CheckCircle2 className="h-4 w-4 text-[#84CC16] shrink-0" />
              <span className="text-xs font-medium text-emerald-100">Cycle-Safe BFS</span>
            </div>
          </div>
        </div>

        <div className="relative z-10">
          <h2 className="text-xl font-semibold leading-snug text-white">
            Trace every operational decision before its ripple reaches production.
          </h2>
          <p className="mt-1.5 text-sm text-emerald-200/90">
            Coordinate managers, team leaders, and execution teams in one auditable workspace.
          </p>
        </div>
      </div>
    </div>
  );
}
