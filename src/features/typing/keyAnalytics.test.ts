import { describe, expect, it } from 'vitest';

import { DEFAULT_WORDS_CONFIG } from '@/engine/config';
import type { EngineSnapshot } from '@/engine/types';
import {
  analyzeKeyAccuracy,
  buildWeakKeysDrill,
  getWeakestKeys,
} from '@/features/typing/keyAnalytics';

function snapshotWith(
  words: string[],
  typedInputs: string[],
  activeWordIndex: number,
): EngineSnapshot {
  return {
    status: 'completed',
    config: DEFAULT_WORDS_CONFIG,
    prompt: {
      id: 'prompt-1',
      text: words.join(' '),
      words,
      generatorVersion: '1.0.0',
    },
    typedInputs,
    activeWordIndex,
    elapsedMs: 4_000,
    attempts: [],
    commitTimestampsMs: [],
    failureReason: null,
  };
}

describe('keyAnalytics', () => {
  it('computes per-key accuracy and ranks weakest keys', () => {
    const snap = snapshotWith(['cat', 'car', 'cap'], ['cat', 'czr', 'czp'], 2);
    const stats = analyzeKeyAccuracy(snap);

    expect(stats.get('c')).toMatchObject({ hits: 3, misses: 0, accuracy: 100 });
    expect(stats.get('a')).toMatchObject({ hits: 1, misses: 2, accuracy: 33.3 });

    const weakest = getWeakestKeys(stats);

    expect(weakest).toHaveLength(1);
    expect(weakest[0]?.key).toBe('a');
  });

  it('builds a deterministic drill targeting the requested weak keys', () => {
    const drill = buildWeakKeysDrill(['q', 'z'], 'english-1k', 42, 8);
    const words = drill.split(' ');

    expect(words).toHaveLength(8);
    expect(words.every((w) => w.includes('q') || w.includes('z'))).toBe(true);
  });
});
