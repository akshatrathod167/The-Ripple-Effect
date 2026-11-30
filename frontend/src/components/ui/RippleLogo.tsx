export function RippleLogo({
  collapsed = false,
  dark = true,
}: {
  collapsed?: boolean;
  dark?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#9EF01A] shadow-[0_0_15px_rgba(158,240,26,0.35)]">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 text-[#0A090F]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-tight">
          <span className="text-base font-black tracking-tight text-white">
            Ripple<span className="text-[#9EF01A]">Ops</span>
          </span>
          <span className="text-[10px] font-semibold tracking-wider uppercase text-[#8E8A9C]">
            Decision Impact
          </span>
        </div>
      )}
    </div>
  );
}
