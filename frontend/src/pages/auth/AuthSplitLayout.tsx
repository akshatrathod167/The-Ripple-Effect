import React from 'react';
import { RippleLogo } from '../../components/ui/RippleLogo';

export function AuthSplitLayout({
  children,
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#090A0F] text-white">
      {/* Left Branding Hero Panel (Matching Image 2 Reference) */}
      <div className="relative flex flex-col justify-between overflow-hidden p-8 sm:p-12 lg:p-16 border-b lg:border-b-0 lg:border-r border-white/5 bg-gradient-to-b from-[#0A0C12] via-[#08090D] to-[#050608]">
        {/* Subtle Ambient Radial Glow */}
        <div className="pointer-events-none absolute -left-20 -top-20 h-96 w-96 rounded-full bg-[#00F5A0]/10 blur-[120px]" />
        <div className="pointer-events-none absolute bottom-10 left-1/3 h-80 w-80 rounded-full bg-[#00D992]/5 blur-[100px]" />

        {/* Top Header Logo */}
        <div className="relative z-10 flex items-center justify-between">
          <RippleLogo dark={true} />
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-emerald-400 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00F5A0] shadow-[0_0_8px_#00F5A0]" />
            v2.4 Ecosystem
          </div>
        </div>

        {/* Big Bold Hero Typography */}
        <div className="relative z-10 my-auto py-12 max-w-xl">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08]">
            <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#00F5A0] via-[#05FFA1] to-[#00D992]">
              LET'S CONNECT
            </span>
            <span className="block text-white mt-1">WITH OUR RIPPLE</span>
            <span className="block text-white">ECOSYSTEM</span>
          </h1>

          <p className="mt-6 text-sm sm:text-base text-slate-400 leading-relaxed max-w-md">
            Seamlessly Enhance The Future Through Our Deterministic Impact Technology.
            Coordinate managers, team leaders, and execution teams in one auditable workspace.
          </p>
        </div>

        {/* Bottom Ghost Typography Watermark (Matching Image 2) */}
        <div className="relative z-0 select-none overflow-hidden pt-4">
          <div className="font-mono font-black text-6xl sm:text-7xl lg:text-8xl tracking-widest text-white/[0.04] uppercase pointer-events-none leading-none -mb-3">
            RIPPLE
          </div>
        </div>
      </div>

      {/* Right Form Panel (Matching Image 2 Reference) */}
      <div className="relative flex flex-col justify-between items-center p-6 sm:p-12 lg:p-16 bg-[#08090E]">
        {/* Subtle Ambient Glow */}
        <div className="pointer-events-none absolute right-0 top-1/4 h-80 w-80 rounded-full bg-[#00F5A0]/5 blur-[120px]" />

        <div className="w-full" />

        {/* Centered Auth Card */}
        <div className="relative z-10 w-full max-w-md my-auto py-6">
          {children}
        </div>

        {/* Footer Copyright */}
        <div className="relative z-10 text-center text-[11px] text-slate-500 pt-6">
          Copyright © 2026 RippleOps. All Rights Reserved.
        </div>
      </div>
    </div>
  );
}
