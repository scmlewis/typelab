import { describe, expect, it } from 'vitest';

import { DEFAULT_WORDS_CONFIG } from '@/engine/config';
import type { EngineSnapshot } from '@/engine/types';
import { buildMissedWordsDrill, extractMissedWords } from '@/features/typing/missedWords';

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
    elapsedMs: 5_000,
    attempts: [],
    commitTimestampsMs: [],
    failureReason: null,
  };
}

describe('extractMissedWords', () => {
  it('returns unique words that were mistyped or skipped in order', () => {
    const snap = snapshotWith(
      ['the', 'quick', 'brown', 'quick', 'fox'],
      ['the', 'qucik', 'brown', 'quik', 'fox'],
      4,
    );

    expect(extractMissedWords(snap)).toEqual(['quick']);
  });

  it('ignores untouched trailing words on timed runs', () => {
    const snap = snapshotWith(['alpha', 'beta', 'gamma', 'delta'], ['alpha', 'bta', '', ''], 2);

    expect(extractMissedWords(snap)).toEqual(['beta']);
  });

  it('returns an empty list for a clean run', () => {
    const snap = snapshotWith(['hello', 'world'], ['hello', 'world'], 1);

    expect(extractMissedWords(snap)).toEqual([]);
  });
});

describe('buildMissedWordsDrill', () => {
  it('returns empty string when there are no missed words', () => {
    expect(buildMissedWordsDrill([])).toBe('');
  });

  it('repeats a small set of missed words to reach the minimum drill length', () => {
    const drill = buildMissedWordsDrill(['rhythm', 'queue'], 6);

    expect(drill).toBe('rhythm queue rhythm queue rhythm queue');
  });
});
