import { AtSign, Calendar, Globe, Hash, RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { Overline } from '@/components/ui/Overline';
import { pickQuote } from '@/engine/content/quotes';
import { VOCABULARY_OPTIONS, languageForVocabulary } from '@/engine/content/word-lists';
import {
  DEFAULT_TIMED_CONFIG,
  DEFAULT_WORDS_CONFIG,
  DURATION_OPTIONS,
  WORD_COUNT_OPTIONS,
} from '@/engine/config';
import type {
  DurationSeconds,
  QuoteTestConfig,
  TestConfig,
  Vocabulary,
  WordCount,
} from '@/engine/types';
import type { Preset } from '@/features/settings/settings';

interface TestToolbarProps {
  config: TestConfig;
  /** Overrides the active mode while the custom-text composer is open. */
  displayMode?: TestConfig['mode'];
  disabled: boolean;
  onChange: (config: TestConfig) => void;
  onCustomText: () => void;
  onRestart: () => void;
  onDailyChallenge?: () => void;
  presets?: readonly Preset[];
  onApplyPreset?: (preset: Preset) => void;
}

function PillButton({
  active = false,
  disabled,
  label,
  onClick,
  icon,
}: {
  active?: boolean;
  disabled: boolean;
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button
      aria-pressed={active}
      className={[
        'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-mono text-xs transition-colors disabled:pointer-events-none disabled:opacity-45',
        active ? 'bg-surface text-accent font-semibold shadow-xs' : 'text-ink-muted hover:text-ink',
      ].join(' ')}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function Divider() {
  return <span aria-hidden="true" className="mx-1 hidden h-4 w-px bg-line sm:inline-block" />;
}

export function TestToolbar({
  config,
  displayMode,
  disabled,
  onChange,
  onCustomText,
  onRestart,
  onDailyChallenge,
  presets = [],
  onApplyPreset,
}: TestToolbarProps) {
  const shared = {
    language: config.language,
    vocabulary: config.vocabulary,
    punctuation: config.punctuation,
    numbers: config.numbers,
    errorPolicy: config.errorPolicy,
    seed: config.seed,
  } as const;

  const switchMode = (mode: 'timed' | 'words' | 'quote') => {
    if (mode === 'quote') {
      const next: QuoteTestConfig = {
        ...shared,
        mode: 'quote',
        durationSeconds: null,
        wordCount: null,
        quoteId: pickQuote(shared.seed).id,
        customText: null,
      };

      onChange(next);
      return;
    }

    onChange(
      mode === 'timed'
        ? { ...DEFAULT_TIMED_CONFIG, ...shared }
        : { ...DEFAULT_WORDS_CONFIG, ...shared },
    );
  };

  const activeMode = displayMode ?? config.mode;
  const usesWordOptions = activeMode === 'timed' || activeMode === 'words';

  const setDuration = (durationSeconds: DurationSeconds) => {
    if (config.mode === 'timed') {
      onChange({ ...config, durationSeconds });
    }
  };

  const setWordCount = (wordCount: WordCount) => {
    if (config.mode === 'words') {
      onChange({ ...config, wordCount });
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {presets.length > 0 ? (
        <div
          aria-label="Saved presets"
          className="flex flex-wrap items-center justify-center gap-2"
          role="group"
        >
          <Overline>Presets</Overline>
          {presets.map((preset) => (
            <Button
              className="font-mono"
              disabled={disabled}
              key={preset.id}
              onClick={() => {
                onApplyPreset?.(preset);
              }}
              size="sm"
              variant="secondary"
            >
              {preset.name}
            </Button>
          ))}
        </div>
      ) : null}

      {/* Monkeytype-style centered floating pill bar */}
      <div className="flex w-fit max-w-full flex-wrap items-center justify-center gap-1 rounded-xl border border-line/70 bg-surface-strong/60 px-2.5 py-1.5">
        {usesWordOptions ? (
          <>
            <div aria-label="Modifiers" className="flex items-center gap-0.5" role="group">
              <PillButton
                active={config.punctuation}
                disabled={disabled}
                icon={<AtSign aria-hidden="true" size={12} />}
                label="Punctuation"
                onClick={() => {
                  onChange({ ...config, punctuation: !config.punctuation });
                }}
              />
              <PillButton
                active={config.numbers}
                disabled={disabled}
                icon={<Hash aria-hidden="true" size={12} />}
                label="Numbers"
                onClick={() => {
                  onChange({ ...config, numbers: !config.numbers });
                }}
              />
            </div>
            <Divider />
          </>
        ) : null}

        <div aria-label="Test mode" className="flex items-center gap-0.5" role="group">
          <PillButton
            active={activeMode === 'timed'}
            disabled={disabled}
            label="Time"
            onClick={() => {
              switchMode('timed');
            }}
          />
          <PillButton
            active={activeMode === 'words'}
            disabled={disabled}
            label="Words"
            onClick={() => {
              switchMode('words');
            }}
          />
          <PillButton
            active={activeMode === 'quote'}
            disabled={disabled}
            label="Quote"
            onClick={() => {
              switchMode('quote');
            }}
          />
          <PillButton
            active={activeMode === 'custom'}
            disabled={disabled}
            label="Text"
            onClick={onCustomText}
          />
          {onDailyChallenge ? (
            <button
              aria-label="Daily challenge"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-mono text-xs text-ink-muted transition-colors hover:text-ink disabled:pointer-events-none disabled:opacity-45"
              disabled={disabled}
              onClick={onDailyChallenge}
              type="button"
            >
              <Calendar aria-hidden="true" size={12} />
              <span className="hidden sm:inline">Daily</span>
            </button>
          ) : null}
        </div>

        {usesWordOptions ? (
          <>
            <Divider />
            {activeMode === 'timed' ? (
              <div aria-label="Duration" className="flex items-center gap-0.5" role="group">
                {DURATION_OPTIONS.map((duration) => (
                  <PillButton
                    active={config.durationSeconds === duration}
                    disabled={disabled}
                    key={duration}
                    label={String(duration)}
                    onClick={() => {
                      setDuration(duration);
                    }}
                  />
                ))}
              </div>
            ) : (
              <div aria-label="Word count" className="flex items-center gap-0.5" role="group">
                {WORD_COUNT_OPTIONS.map((count) => (
                  <PillButton
                    active={config.wordCount === count}
                    disabled={disabled}
                    key={count}
                    label={String(count)}
                    onClick={() => {
                      setWordCount(count);
                    }}
                  />
                ))}
              </div>
            )}

            <Divider />

            <label className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-xs text-ink-muted hover:text-ink">
              <Globe aria-hidden="true" size={12} />
              <select
                aria-label="Vocabulary"
                className="cursor-pointer bg-transparent font-mono text-xs text-ink focus:outline-none disabled:opacity-45"
                disabled={disabled}
                onChange={(event) => {
                  const nextVocabulary = event.target.value as Vocabulary;
                  onChange({
                    ...config,
                    vocabulary: nextVocabulary,
                    language: languageForVocabulary(nextVocabulary),
                  });
                }}
                value={config.vocabulary}
              >
                {VOCABULARY_OPTIONS.map((option) => (
                  <option className="bg-surface text-ink" key={option.value} value={option.value}>
                    {option.shortLabel}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : null}

        <Divider />

        <button
          aria-label="Restart test"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 font-mono text-xs text-ink-muted transition-colors hover:bg-surface hover:text-ink"
          onClick={onRestart}
          title="Restart test (Tab + Enter)"
          type="button"
        >
          <RotateCcw aria-hidden="true" size={13} />
          <span className="sr-only">Restart</span>
        </button>
      </div>
    </div>
  );
}
