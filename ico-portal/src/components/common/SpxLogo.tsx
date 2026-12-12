interface SpxLogoProps {
  collapsed?: boolean;
  isAdmin?: boolean;
}

export function SpxLogo({ collapsed = false, isAdmin = false }: SpxLogoProps) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
          isAdmin
            ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
            : 'bg-blue-500/15 border-blue-500/30 text-blue-300'
        }`}
      >
        <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none" aria-hidden="true">
          <path
            d="M16 3L27 9.5V22.5L16 29L5 22.5V9.5L16 3Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M11 12.5L16 9.5L21 12.5L16 15.5L11 12.5Z"
            fill="currentColor"
            fillOpacity="0.85"
          />
          <path
            d="M11 16.5L16 19.5L21 16.5V20.5L16 23.5L11 20.5V16.5Z"
            fill="currentColor"
            fillOpacity="0.45"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap">
            SPX Blockchain
          </div>
          <div className="text-xs text-slate-400 whitespace-nowrap truncate">
            {isAdmin ? 'Administration Portal' : 'ICO Investor Portal'}
          </div>
        </div>
      )}
    </div>
  );
}
