import { Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import type { KeyStats } from '@/features/typing/keyAnalytics';
import { getWeakestKeys } from '@/features/typing/keyAnalytics';

const QWERTY_ROWS: readonly (readonly string[])[] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

interface KeyboardHeatmapProps {
  stats: ReadonlyMap<string, KeyStats>;
  onTrainWeakKeys?: ((keys: string[]) => void) | undefined;
}

export function KeyboardHeatmap({ stats, onTrainWeakKeys }: KeyboardHeatmapProps) {
  if (stats.size === 0) {
    return null;
  }

  const weakest = getWeakestKeys(stats, 5);

  return (
    <section
      aria-labelledby="key-heatmap-title"
      className="mt-8 border-t border-line pt-6"
      data-testid="keyboard-heatmap"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl tracking-tight" id="key-heatmap-title">
            Key accuracy map
          </h3>
          <p className="mt-1 text-xs text-ink-muted">
            {weakest.length === 0
              ? 'Every key reached in this run was clean.'
              : `Weakest keys: ${weakest
                  .map((entry) => `${entry.key.toUpperCase()} (${entry.accuracy}%)`)
                  .join(' · ')}`}
          </p>
        </div>

        {weakest.length > 0 && onTrainWeakKeys ? (
          <Button
            onClick={() => {
              onTrainWeakKeys(weakest.map((entry) => entry.key));
            }}
            size="sm"
            variant="secondary"
          >
            <Sparkles aria-hidden="true" size={13} />
            Train weak keys
          </Button>
        ) : null}
      </div>

      <div aria-hidden="true" className="mt-4 flex flex-col items-center gap-1.5 overflow-x-auto">
        {QWERTY_ROWS.map((row, rowIndex) => (
          <div
            className="flex gap-1.5"
            key={rowIndex}
            style={{ paddingLeft: `${rowIndex * 12}px` }}
          >
            {row.map((key) => {
              const entry = stats.get(key);
              const tone = keyTone(entry);
              const title = entry
                ? `${key.toUpperCase()}: ${entry.hits}/${entry.total} (${entry.accuracy}%)`
                : `${key.toUpperCase()}: unused`;

              return (
                <div
                  className={[
                    'flex size-8 flex-col items-center justify-center rounded-lg border font-mono text-xs transition-colors sm:size-10',
                    tone,
                  ].join(' ')}
                  key={key}
                  title={title}
                >
                  <span className="font-semibold uppercase leading-none">{key}</span>
                  {entry ? (
                    <span className="mt-0.5 text-[0.55rem] leading-none opacity-80">
                      {Math.round(entry.accuracy)}%
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

function keyTone(entry: KeyStats | undefined): string {
  if (!entry) {
    return 'border-line/70 bg-paper/60 text-ink-muted/60';
  }

  if (entry.accuracy >= 95) {
    return 'border-success/35 bg-success/10 text-ink';
  }

  if (entry.accuracy >= 80) {
    return 'border-accent/45 bg-accent-soft/80 text-ink';
  }

  return 'border-danger/50 bg-danger/15 text-danger';
}
