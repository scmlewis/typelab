import type { TestConfig } from '@/engine/types';
import type { TypingTextWidth } from '@/features/settings/settings';
import { formatDuration, formatPercent } from '@/features/typing/format';
import { useLiveMetrics } from '@/features/typing/useLiveMetrics';
import { useTypingSelector } from '@/features/typing/useTypingSelector';
import type { TypingStore } from '@/features/typing/typingStore';

const WIDTH_CLASS: Record<TypingTextWidth, string> = {
  narrow: 'max-w-2xl',
  default: 'max-w-3xl',
  wide: 'max-w-none',
};

interface LiveStatsProps {
  store: TypingStore;
  config: TestConfig;
  textWidth?: TypingTextWidth;
}

export function LiveStats({ store, config, textWidth = 'default' }: LiveStatsProps) {
  const { netWpm, rawWpm, accuracy, elapsedMs } = useLiveMetrics(store);
  const status = useTypingSelector(store, (state) => state.snapshot.status);
  const activeWordIndex = useTypingSelector(store, (state) => state.snapshot.activeWordIndex);
  const totalWords = useTypingSelector(store, (state) => state.snapshot.prompt.words.length);

  const remainingSeconds =
    config.mode === 'timed'
      ? Math.max(0, Math.ceil((config.durationSeconds * 1_000 - elapsedMs) / 1_000))
      : null;

  const primaryLabel =
    config.mode === 'timed' ? 'Left' : config.mode === 'words' ? 'Words' : 'Time';
  const primaryValue =
    remainingSeconds !== null
      ? String(remainingSeconds)
      : config.mode === 'words'
        ? `${Math.min(activeWordIndex, config.wordCount)}/${config.wordCount}`
        : status === 'idle'
          ? `0/${totalWords}`
          : formatDuration(elapsedMs);

  return (
    <dl
      className={[
        'mx-auto mt-6 flex flex-wrap items-baseline justify-between gap-4 sm:mt-8',
        WIDTH_CLASS[textWidth],
      ].join(' ')}
    >
      <div className="flex items-baseline gap-2">
        <dt className="sr-only">{primaryLabel}</dt>
        <dd className="font-mono text-2xl font-semibold tabular-nums text-accent sm:text-3xl">
          {primaryValue}
        </dd>
      </div>

      <div
        className={[
          'flex items-baseline gap-5 transition-opacity duration-200',
          status === 'running' ? 'opacity-100' : 'opacity-65',
        ].join(' ')}
      >
        <MiniStat label="WPM" value={netWpm.toFixed(0)} />
        <MiniStat label="Raw" value={rawWpm.toFixed(0)} />
        <MiniStat label="Acc" value={formatPercent(accuracy, 0)} />
      </div>
    </dl>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-ink-muted">
        {label}
      </dt>
      <dd className="font-mono text-base font-medium tabular-nums text-ink sm:text-lg">{value}</dd>
    </div>
  );
}
