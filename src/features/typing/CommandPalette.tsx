import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';

import {
  DEFAULT_TIMED_CONFIG,
  DEFAULT_WORDS_CONFIG,
  DURATION_OPTIONS,
  WORD_COUNT_OPTIONS,
} from '@/engine/config';
import { pickQuote } from '@/engine/content/quotes';
import { VOCABULARY_OPTIONS, languageForVocabulary } from '@/engine/content/word-lists';
import type { ErrorPolicy, TestConfig } from '@/engine/types';
import { formatDailyKey } from '@/features/typing/dailyChallenge';
import type {
  Appearance,
  CaretStyle,
  PaceCaretMode,
  Preset,
  SoundProfile,
  ThemePreference,
} from '@/features/settings/settings';
import { PALETTE_OPTIONS } from '@/features/settings/theme';

export interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  active?: boolean;
  keywords: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  config: TestConfig;
  appearance: Appearance;
  presets: readonly Preset[];
  onClose: () => void;
  onChangeConfig: (config: TestConfig) => void;
  onOpenCustomText: () => void;
  onRestart: () => void;
  onRepeat: () => void;
  onDailyChallenge?: () => void;
  onApplyPreset: (preset: Preset) => void;
  onUpdateAppearance: (patch: Partial<Appearance>) => void;
}

const ERROR_POLICIES: readonly { value: ErrorPolicy; label: string; hint: string }[] = [
  { value: 'free', label: 'Error policy: Free', hint: 'Allow mistakes and backspace' },
  { value: 'strict', label: 'Error policy: Strict', hint: 'End run on first mismatch' },
  { value: 'no-backspace', label: 'Error policy: No backspace', hint: 'Forward only' },
];

const THEMES: readonly { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Theme: Light' },
  { value: 'dark', label: 'Theme: Dark' },
  { value: 'system', label: 'Theme: System' },
];

const CARETS: readonly { value: CaretStyle; label: string }[] = [
  { value: 'line', label: 'Caret: Line' },
  { value: 'block', label: 'Caret: Block' },
  { value: 'underline', label: 'Caret: Underline' },
];

const SOUND_PROFILES: readonly { value: SoundProfile; label: string }[] = [
  { value: 'soft', label: 'Sound profile: Soft' },
  { value: 'mechanical', label: 'Sound profile: Mechanical' },
  { value: 'typewriter', label: 'Sound profile: Typewriter' },
];

const PACE_CARETS: readonly { value: PaceCaretMode; label: string }[] = [
  { value: 'off', label: 'Pace caret: Off' },
  { value: 'pb', label: 'Pace caret: Personal best' },
  { value: '60', label: 'Pace caret: 60 WPM' },
  { value: '80', label: 'Pace caret: 80 WPM' },
  { value: '100', label: 'Pace caret: 100 WPM' },
  { value: '120', label: 'Pace caret: 120 WPM' },
];

export function CommandPalette({
  open,
  config,
  appearance,
  presets,
  onClose,
  onChangeConfig,
  onOpenCustomText,
  onRestart,
  onRepeat,
  onDailyChallenge,
  onApplyPreset,
  onUpdateAppearance,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setQuery('');
    setSelectedIndex(0);
    // Focus after mount so screen readers announce the dialog cleanly.
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const shared = {
      language: config.language,
      vocabulary: config.vocabulary,
      punctuation: config.punctuation,
      numbers: config.numbers,
      errorPolicy: config.errorPolicy,
      seed: config.seed,
    } as const;

    const list: CommandItem[] = [
      {
        id: 'action-restart',
        group: 'Actions',
        label: 'Restart test (new prompt)',
        hint: 'Tab + Enter',
        keywords: 'restart next new reset prompt',
        run: onRestart,
      },
      {
        id: 'action-repeat',
        group: 'Actions',
        label: 'Repeat current text',
        keywords: 'repeat same prompt retry',
        run: onRepeat,
      },
      ...(onDailyChallenge
        ? [
            {
              id: 'action-daily',
              group: 'Actions',
              label: `Daily Bench · ${formatDailyKey()}`,
              hint: 'Same prompt for everyone today',
              keywords: 'daily challenge today seed bench',
              run: onDailyChallenge,
            },
          ]
        : []),
    ];

    for (const preset of presets) {
      list.push({
        id: `preset-${preset.id}`,
        group: 'Presets',
        label: `Preset: ${preset.name}`,
        keywords: `preset ${preset.name.toLowerCase()}`,
        run: () => {
          onApplyPreset(preset);
        },
      });
    }

    for (const duration of DURATION_OPTIONS) {
      list.push({
        id: `mode-timed-${duration}`,
        group: 'Mode',
        label: `Timed · ${duration} seconds`,
        active: config.mode === 'timed' && config.durationSeconds === duration,
        keywords: `time timed ${duration}s seconds mode`,
        run: () => {
          onChangeConfig({ ...DEFAULT_TIMED_CONFIG, ...shared, durationSeconds: duration });
        },
      });
    }

    for (const count of WORD_COUNT_OPTIONS) {
      list.push({
        id: `mode-words-${count}`,
        group: 'Mode',
        label: `Words · ${count} words`,
        active: config.mode === 'words' && config.wordCount === count,
        keywords: `words count ${count} mode`,
        run: () => {
          onChangeConfig({ ...DEFAULT_WORDS_CONFIG, ...shared, wordCount: count });
        },
      });
    }

    list.push(
      {
        id: 'mode-quote',
        group: 'Mode',
        label: 'Quote mode',
        active: config.mode === 'quote',
        keywords: 'quote passage book mode',
        run: () => {
          onChangeConfig({
            ...shared,
            mode: 'quote',
            durationSeconds: null,
            wordCount: null,
            quoteId: pickQuote(shared.seed).id,
            customText: null,
          });
        },
      },
      {
        id: 'mode-custom',
        group: 'Mode',
        label: 'Custom text…',
        active: config.mode === 'custom',
        keywords: 'custom paste text mode',
        run: onOpenCustomText,
      },
    );

    for (const policy of ERROR_POLICIES) {
      list.push({
        id: `policy-${policy.value}`,
        group: 'Policy',
        label: policy.label,
        hint: policy.hint,
        active: config.errorPolicy === policy.value,
        keywords: `policy error ${policy.value} ${policy.hint.toLowerCase()}`,
        run: () => {
          onChangeConfig({ ...config, errorPolicy: policy.value });
        },
      });
    }

    list.push(
      {
        id: 'mod-punctuation',
        group: 'Modifiers',
        label: config.punctuation ? 'Disable punctuation' : 'Enable punctuation',
        active: config.punctuation,
        keywords: 'punctuation symbols toggle modifier',
        run: () => {
          onChangeConfig({ ...config, punctuation: !config.punctuation });
        },
      },
      {
        id: 'mod-numbers',
        group: 'Modifiers',
        label: config.numbers ? 'Disable numbers' : 'Enable numbers',
        active: config.numbers,
        keywords: 'numbers digits toggle modifier',
        run: () => {
          onChangeConfig({ ...config, numbers: !config.numbers });
        },
      },
    );

    for (const vocab of VOCABULARY_OPTIONS) {
      list.push({
        id: `vocab-${vocab.value}`,
        group: 'Language',
        label: vocab.label,
        active: config.vocabulary === vocab.value,
        keywords: `vocabulary language pack ${vocab.value} ${vocab.label.toLowerCase()}`,
        run: () => {
          onChangeConfig({
            ...config,
            vocabulary: vocab.value,
            language: languageForVocabulary(vocab.value),
          });
        },
      });
    }

    for (const theme of THEMES) {
      list.push({
        id: `theme-${theme.value}`,
        group: 'Appearance',
        label: theme.label,
        active: appearance.theme === theme.value,
        keywords: `theme appearance color ${theme.value}`,
        run: () => {
          onUpdateAppearance({ theme: theme.value });
        },
      });
    }

    for (const palette of PALETTE_OPTIONS) {
      list.push({
        id: `palette-${palette.value}`,
        group: 'Appearance',
        label: `Palette: ${palette.label}`,
        active: appearance.palette === palette.value,
        keywords: `palette accent color ${palette.value} ${palette.label.toLowerCase()}`,
        run: () => {
          onUpdateAppearance({ palette: palette.value });
        },
      });
    }

    list.push(
      {
        id: 'appearance-focus',
        group: 'Appearance',
        label: appearance.focusMode ? 'Focus mode: Disable' : 'Focus mode: Enable',
        hint: 'Dim chrome while typing',
        active: appearance.focusMode,
        keywords: 'focus zen dim chrome distraction',
        run: () => {
          onUpdateAppearance({ focusMode: !appearance.focusMode });
        },
      },
      {
        id: 'appearance-sounds',
        group: 'Appearance',
        label: appearance.sounds.enabled ? 'Key sounds: Mute' : 'Key sounds: Enable',
        active: appearance.sounds.enabled,
        keywords: 'sound audio click mute',
        run: () => {
          onUpdateAppearance({
            sounds: { ...appearance.sounds, enabled: !appearance.sounds.enabled },
          });
        },
      },
    );

    for (const profile of SOUND_PROFILES) {
      list.push({
        id: `sound-profile-${profile.value}`,
        group: 'Appearance',
        label: profile.label,
        active: appearance.sounds.profile === profile.value,
        keywords: `sound audio profile ${profile.value}`,
        run: () => {
          onUpdateAppearance({
            sounds: { ...appearance.sounds, enabled: true, profile: profile.value },
          });
        },
      });
    }

    for (const caret of CARETS) {
      list.push({
        id: `caret-${caret.value}`,
        group: 'Appearance',
        label: caret.label,
        active: appearance.caret.style === caret.value,
        keywords: `caret cursor ${caret.value}`,
        run: () => {
          onUpdateAppearance({ caret: { ...appearance.caret, style: caret.value } });
        },
      });
    }

    for (const pace of PACE_CARETS) {
      list.push({
        id: `pace-${pace.value}`,
        group: 'Appearance',
        label: pace.label,
        active: appearance.paceCaret === pace.value,
        keywords: `pace caret ghost racer wpm ${pace.value}`,
        run: () => {
          onUpdateAppearance({ paceCaret: pace.value });
        },
      });
    }

    return list;
  }, [
    appearance,
    config,
    onApplyPreset,
    onChangeConfig,
    onDailyChallenge,
    onOpenCustomText,
    onRepeat,
    onRestart,
    onUpdateAppearance,
    presets,
  ]);

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();

    if (trimmed.length === 0) {
      return items;
    }

    const terms = trimmed.split(/\s+/);

    return items.filter((item) => {
      const haystack =
        `${item.group} ${item.label} ${item.hint ?? ''} ${item.keywords}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }, [items, query]);

  const clampedIndex = filtered.length === 0 ? 0 : Math.min(selectedIndex, filtered.length - 1);

  if (!open) {
    return null;
  }

  const execute = (item: CommandItem) => {
    item.run();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/40 px-4 pt-[12vh] backdrop-blur-[2px]"
      data-testid="command-palette-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        aria-label="Command palette"
        aria-modal="true"
        className="w-full max-w-lg overflow-hidden rounded-card border border-line bg-surface shadow-card"
        role="dialog"
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Search aria-hidden="true" className="shrink-0 text-ink-muted" size={16} />
          <input
            aria-label="Search commands"
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
            onChange={(event) => {
              setQuery(event.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                onClose();
                return;
              }

              if (event.key === 'ArrowDown') {
                event.preventDefault();
                setSelectedIndex((prev) =>
                  filtered.length === 0 ? 0 : (prev + 1) % filtered.length,
                );
                return;
              }

              if (event.key === 'ArrowUp') {
                event.preventDefault();
                setSelectedIndex((prev) =>
                  filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length,
                );
                return;
              }

              if (event.key === 'Enter') {
                const chosen = filtered[clampedIndex];

                if (chosen) {
                  event.preventDefault();
                  execute(chosen);
                }
              }
            }}
            placeholder="Type a command, mode, policy, or theme…"
            ref={inputRef}
            type="text"
            value={query}
          />
          <kbd className="rounded border border-line px-1.5 py-0.5 font-mono text-[0.65rem] text-ink-muted">
            Esc
          </kbd>
        </div>

        <ul aria-label="Commands" className="max-h-80 overflow-y-auto py-2" role="listbox">
          {filtered.length === 0 ? (
            <li className="px-4 py-6 text-center text-sm text-ink-muted">No matching commands.</li>
          ) : (
            filtered.map((item, index) => {
              const selected = index === clampedIndex;

              return (
                <li aria-selected={selected} key={item.id} role="option">
                  <button
                    className={[
                      'flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors',
                      selected
                        ? 'bg-accent-soft/70 text-ink'
                        : 'text-ink hover:bg-surface-strong/60',
                    ].join(' ')}
                    onClick={() => {
                      execute(item);
                    }}
                    onMouseEnter={() => {
                      setSelectedIndex(index);
                    }}
                    type="button"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="w-16 shrink-0 font-mono text-[0.65rem] uppercase tracking-[0.14em] text-ink-muted">
                        {item.group}
                      </span>
                      <span className="truncate font-medium">{item.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-ink-muted">
                      {item.hint ? <span className="hidden sm:inline">{item.hint}</span> : null}
                      {item.active ? (
                        <span className="rounded-full bg-accent/15 px-2 py-0.5 font-mono text-[0.6rem] uppercase tracking-[0.12em] text-accent">
                          Active
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
