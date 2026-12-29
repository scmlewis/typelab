import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router';

import { buttonStyles } from '@/components/ui/styles';
import type { SettingsNotice } from '@/features/settings/settingsRepository';
import { useSettings } from '@/features/settings/settingsContext';

const navLinkClassName = ({ isActive }: { isActive: boolean }) =>
  buttonStyles({
    variant: isActive ? 'primary' : 'ghost',
    size: 'link',
    weight: 'normal',
  });

const NOTICE_COPY: Record<SettingsNotice, string> = {
  corrupt:
    'Saved settings could not be read. A backup was kept in this browser and defaults were restored.',
  newer:
    'Settings were saved by a newer TypeLab version. Defaults are in use; reset settings to overwrite them.',
  unavailable: 'This browser blocked settings storage, so defaults apply for this session.',
};

export function AppLayout() {
  const { notice, error, dismissNotice } = useSettings();
  const banner = error ?? (notice === null ? null : NOTICE_COPY[notice]);

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <a
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-sm text-paper focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        href="#main"
      >
        Skip to content
      </a>

      <header className="focus-dim border-b border-line/80">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <NavLink className="group flex items-center gap-3" to="/" end>
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-xl bg-ink font-mono text-sm font-semibold text-paper transition-transform group-hover:-rotate-3"
            >
              T
            </span>
            <span className="font-display text-xl tracking-tight">
              TypeLab<span className="text-accent">.</span>
            </span>
          </NavLink>

          <nav aria-label="Primary" className="flex items-center gap-1">
            <NavLink className={navLinkClassName} to="/" end>
              Test
            </NavLink>
            <NavLink className={navLinkClassName} to="/history">
              History
            </NavLink>
            <NavLink className={navLinkClassName} to="/settings">
              Settings
            </NavLink>
          </nav>
        </div>
      </header>

      {banner ? (
        <div className="border-b border-line/80 bg-accent-soft/60">
          <div className="mx-auto flex w-full max-w-6xl items-start justify-between gap-4 px-5 py-3 sm:px-8">
            <p className="text-xs leading-5 text-ink" role="status">
              {banner}
            </p>
            {notice !== null ? (
              <button
                className="shrink-0 text-xs font-medium underline underline-offset-4"
                onClick={dismissNotice}
                type="button"
              >
                Dismiss
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-20 pt-6 sm:px-8 sm:pt-16" id="main">
        <Suspense fallback={<p className="py-12 text-sm text-ink-muted">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="focus-dim border-t border-line/80">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-5 py-5 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>Local-only by design. No account. No tracking.</p>
          <div className="flex items-center gap-3 font-mono uppercase tracking-[0.16em]">
            <NavLink
              className="rounded-full px-2 py-1 underline underline-offset-4 hover:text-ink"
              to="/about"
            >
              About
            </NavLink>
            <p>Local-first</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
