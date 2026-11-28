export function RippleLogo({
  collapsed = false,
  dark = false,
}: {
  collapsed?: boolean;
  dark?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#172554] shadow-sm">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
          <circle cx="16" cy="16" r="11" stroke="#84CC16" strokeWidth="1.75" strokeOpacity="0.45" />
          <circle cx="16" cy="16" r="6.5" stroke="#84CC16" strokeWidth="1.75" strokeOpacity="0.8" />
          <circle cx="16" cy="16" r="2.75" fill="#84CC16" />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className={`text-base font-bold tracking-tight ${dark ? 'text-white' : 'text-[#172554]'}`}>
            Ripple<span className="text-[#2563EB]">Ops</span>
          </span>
          <span className={`text-[10px] font-medium tracking-wider uppercase ${dark ? 'text-slate-300' : 'text-[#6B7280]'}`}>
            Decision Impact
          </span>
        </div>
      )}
    </div>
  );
}
