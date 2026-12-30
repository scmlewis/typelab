import { lazy, Suspense } from 'react';
import { ArrowRight, Repeat2, Target, Trophy } from 'lucide-react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Metric } from '@/components/ui/Metric';
import { StatusMessage } from '@/components/ui/StatusMessage';
import { getQuoteById } from '@/engine/content/quotes';
import type { EngineStatus, TestResult } from '@/engine/types';
import { SharePanel } from '@/features/share/SharePanel';
import { KeyboardHeatmap } from '@/features/typing/KeyboardHeatmap';
import type { KeyStats } from '@/features/typing/keyAnalytics';
import {
  describeResultMode,
  formatDuration,
  formatLanguage,
  formatPercent,
  formatTimestamp,
} from '@/features/typing/format';

/** Lazy-load Recharts only when a run finishes with enough samples to chart. */
const SpeedChart = lazy(async () => {
  const module = await import('@/features/history/SpeedChart');

  return { default: module.SpeedChart };
});

export type BenchComparison =
  { kind: 'best' } | { kind: 'behind'; gap: number; bestNetWpm: number } | null;

interface ResultPanelProps {
  result: TestResult | null;
  status: EngineStatus;
  comparison?: BenchComparison;
  missedWords?: readonly string[];
  keyStats?: ReadonlyMap<string, KeyStats> | undefined;
  onNext: () => void;
  onRepeat: () => void;
  onPracticeMissed?: (() => void) | undefined;
  onTrainWeakKeys?: ((keys: string[]) => void) | undefined;
}

export function ResultPanel({
  result,
  status,
  comparison = null,
  missedWords = [],
  keyStats,
  onNext,
  onRepeat,
  onPracticeMissed,
  onTrainWeakKeys,
}: ResultPanelProps) {
  const cancelled = status === 'cancelled' || result === null;
  const failed = status === 'failed';
  const quote =
    result !== null && result.configuration.mode === 'quote'
      ? getQuoteById(result.configuration.quoteId)
      : null;

  return (
    <section
      aria-live="polite"
      className="mt-6 rounded-card border border-line bg-surface p-6 shadow-card sm:p-8"
      data-testid="result-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-accent">
              {cancelled ? 'Test / cancelled' : failed ? 'Result / failed' : 'Result / recorded'}
            </p>
            {comparison?.kind === 'best' ? (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[0.65rem] font-medium uppercase tracking-[0.14em] text-accent"
                data-testid="pb-badge"
              >
                <Trophy aria-hidden="true" size={11} />
                Personal best
              </span>
            ) : comparison?.kind === 'behind' ? (
              <span
                className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-ink-muted"
                data-testid="pb-delta"
              >
                {comparison.gap.toFixed(1)} WPM off PB ({comparison.bestNetWpm.toFixed(0)})
              </span>
            ) : null}
          </div>
          <h2 className="mt-2 font-display text-2xl leading-tight tracking-tight sm:text-3xl">
            {cancelled ? 'Run cancelled.' : failed ? 'Run ended early.' : 'Run complete.'}
          </h2>
          <p className="mt-1 text-xs leading-5 text-ink-muted">
            {cancelled
              ? 'Nothing was recorded. Start another run when you are ready.'
              : failed
                ? 'Strict mode stops at the first mismatch. This run is kept for history but excluded from personal bests.'
                : `${describeResultMode(result)} · ${formatLanguage(result.language)} · ${formatTimestamp(result.completedAt)}`}
          </p>
        </div>
      </div>

      {result ? (
        <>
          {/* Monkeytype-style split hero: stacked WPM + ACC on the left, SpeedChart on the right */}
          <div className="mt-6 grid gap-8 lg:grid-cols-[180px_1fr] lg:items-center">
            <dl className="flex flex-row flex-wrap gap-8 lg:flex-col lg:gap-5">
              <div>
                <dt className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">
                  wpm
                </dt>
                <dd
                  className="mt-1 font-mono text-5xl font-semibold leading-none tabular-nums text-accent sm:text-6xl"
                  data-testid="result-net-wpm"
                >
                  {result.netWpm.toFixed(0)}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-xs uppercase tracking-[0.16em] text-ink-muted">
                  acc
                </dt>
                <dd className="mt-1 font-mono text-4xl font-semibold leading-none tabular-nums text-accent sm:text-5xl">
                  {formatPercent(result.accuracy, 0)}
                </dd>
              </div>
            </dl>

            <div className="min-w-0">
              {result.samples.length >= 2 ? (
                <Suspense
                  fallback={<p className="py-10 text-xs text-ink-muted">Loading speed chart…</p>}
                >
                  <SpeedChart samples={result.samples} />
                </Suspense>
              ) : (
                <p className="rounded-xl border border-line/70 bg-paper/60 px-4 py-6 text-xs text-ink-muted">
                  Run a few seconds longer to plot your per-second speed curve here.
                </p>
              )}
            </div>
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-6 sm:grid-cols-4">
            <Metric label="Raw WPM" value={result.rawWpm.toFixed(1)} />
            <Metric
              label="Characters"
              value={`${result.characterStatistics.correct}/${result.characterStatistics.incorrect}/${result.characterStatistics.extra}/${result.characterStatistics.missed}`}
            />
            <Metric label="Consistency" value={formatPercent(result.consistency, 1)} />
            <Metric label="Time" value={formatDuration(result.durationMs)} />
          </dl>

          {keyStats && keyStats.size > 0 ? (
            <KeyboardHeatmap onTrainWeakKeys={onTrainWeakKeys} stats={keyStats} />
          ) : null}

          {result.flags.length > 0 ? (
            <StatusMessage className="mt-6" tone="info">
              {describeFlags(result.flags)}
            </StatusMessage>
          ) : null}

          {quote ? (
            <p
              className="mt-6 text-right font-display text-sm leading-6 text-ink-muted"
              data-testid="quote-source"
            >
              <cite>{quote.source}</cite> · {quote.author}
            </p>
          ) : null}
        </>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Button onClick={onNext} size="lg" variant="primary">
          Next test
          <ArrowRight aria-hidden="true" size={15} />
        </Button>
        <Button onClick={onRepeat} size="lg">
          <Repeat2 aria-hidden="true" size={15} />
          Repeat text
        </Button>
        {missedWords.length > 0 && onPracticeMissed ? (
          <Button onClick={onPracticeMissed} size="lg">
            <Target aria-hidden="true" size={15} />
            Practice missed ({missedWords.length})
          </Button>
        ) : null}
        {result ? (
          <Link
            className="text-xs font-medium text-ink-muted underline underline-offset-4 hover:text-ink"
            to={`/results/${result.id}`}
          >
            Full details →
          </Link>
        ) : null}
        <span className="text-xs text-ink-muted">
          or press <kbd className="font-mono text-ink">Tab</kbd> +{' '}
          <kbd className="font-mono text-ink">Enter</kbd> /{' '}
          <kbd className="font-mono text-ink">Ctrl</kbd> +{' '}
          <kbd className="font-mono text-ink">Enter</kbd>
        </span>
      </div>

      {result ? <SharePanel result={result} /> : null}
    </section>
  );
}

function describeFlags(flags: TestResult['flags']): string {
  const parts: string[] = [];

  if (flags.includes('failed')) {
    parts.push('Failed runs are excluded from personal bests.');
  }

  if (flags.includes('no-input')) {
    parts.push('No characters were recorded.');
  }

  if (flags.includes('under-one-second')) {
    parts.push('Runs under one second are excluded from personal bests.');
  }

  if (flags.includes('low-confidence')) {
    parts.push('Only the first ten minutes of interval data were kept.');
  }

  return parts.join(' ');
}
