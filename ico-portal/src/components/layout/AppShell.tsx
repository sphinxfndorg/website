import { useState, type ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { useSpxStore } from '../../store/useSpxStore';

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const realPaymentsEnabled = useSpxStore((state) => state.realPaymentsEnabled);

  return (
    <div className="min-h-screen flex bg-[#070B14] text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopHeader onOpenMobileMenu={() => setMobileOpen(true)} />

        {/* Server-backed payment status notice */}
        <div className="px-4 lg:px-6 py-2 bg-slate-900/50 border-b border-slate-800/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <span>{realPaymentsEnabled
            ? 'Payments enabled · send only the configured USDT asset and submit the transaction for manual review.'
            : 'Real payments are disabled. No funds are accepted until an administrator enables the server-side payment control.'}</span>
          <span className="font-mono text-slate-500">SPX ICO Portal</span>
        </div>

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
