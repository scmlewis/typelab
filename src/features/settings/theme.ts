import { useEffect } from 'react';

import type { PalettePreference, ThemePreference } from '@/features/settings/settings';

export type ResolvedTheme = 'light' | 'dark';

export interface PaletteOption {
  value: PalettePreference;
  label: string;
  swatchLight: string;
  swatchDark: string;
}

export const PALETTE_OPTIONS: readonly PaletteOption[] = [
  { value: 'teal', label: 'Lab Teal', swatchLight: '#1f6f5f', swatchDark: '#5fb3a1' },
  { value: 'serika', label: 'Serika', swatchLight: '#9a6700', swatchDark: '#e2b714' },
  { value: 'nord', label: 'Nord', swatchLight: '#2e6f8c', swatchDark: '#88c0d0' },
  { value: 'botanical', label: 'Botanical', swatchLight: '#236b4b', swatchDark: '#7ec8a0' },
  { value: 'terracotta', label: 'Terracotta', swatchLight: '#a8451f', swatchDark: '#e07b54' },
  { value: 'cobalt', label: 'Cobalt', swatchLight: '#1d4ed8', swatchDark: '#60a5fa' },
  { value: 'plum', label: 'Plum', swatchLight: '#7e22ce', swatchDark: '#c084fc' },
  { value: 'amber', label: 'Amber', swatchLight: '#9a4d09', swatchDark: '#f0a54a' },
];

const BROWSER_CHROME: Record<ResolvedTheme, string> = {
  light: '#f2f3f0',
  dark: '#13161a',
};

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'system') {
    return systemPrefersDark ? 'dark' : 'light';
  }

  return preference;
}

export function applyTheme(
  theme: ResolvedTheme,
  root: HTMLElement = document.documentElement,
): void {
  root.dataset['theme'] = theme;

  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', BROWSER_CHROME[theme]);
}

export function applyPalette(
  palette: PalettePreference,
  root: HTMLElement = document.documentElement,
): void {
  root.dataset['palette'] = palette;
}

/**
 * Keep the document theme in sync with the saved preference. `system` also
 * follows changes to the operating-system scheme while the app is open.
 */
export function useTheme(preference: ThemePreference): void {
  useEffect(() => {
    const query =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    const apply = () => {
      applyTheme(resolveTheme(preference, query?.matches ?? false));
    };

    apply();

    if (preference !== 'system' || query === null) {
      return undefined;
    }

    query.addEventListener('change', apply);

    return () => {
      query.removeEventListener('change', apply);
    };
  }, [preference]);
}

export function usePalette(palette: PalettePreference): void {
  useEffect(() => {
    applyPalette(palette);
  }, [palette]);
}
