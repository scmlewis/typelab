import { getWordList } from '@/engine/content/word-lists';
import { createRandom } from '@/engine/random';
import type { EngineSnapshot, Vocabulary } from '@/engine/types';

export interface KeyStats {
  key: string;
  hits: number;
  misses: number;
  total: number;
  accuracy: number;
}

/**
 * Computes per-character accuracy across all reached words in a finished run.
 * Characters are normalized to lowercase so 'A' and 'a' aggregate on the 'a' key.
 */
export function analyzeKeyAccuracy(snapshot: EngineSnapshot): Map<string, KeyStats> {
  const counts = new Map<string, { hits: number; misses: number }>();
  const limit = Math.min(snapshot.prompt.words.length, snapshot.typedInputs.length);

  for (let wordIndex = 0; wordIndex < limit; wordIndex += 1) {
    const target = snapshot.prompt.words[wordIndex];
    const typed = snapshot.typedInputs[wordIndex] ?? '';

    if (!target) {
      continue;
    }

    if (wordIndex > snapshot.activeWordIndex && typed.length === 0) {
      continue;
    }

    if (wordIndex === snapshot.activeWordIndex && typed.length === 0) {
      continue;
    }

    const charLimit = wordIndex === snapshot.activeWordIndex ? typed.length : target.length;

    for (let index = 0; index < charLimit; index += 1) {
      const expected = target.charAt(index);

      if (!expected) {
        continue;
      }

      const key = expected.toLowerCase();
      const entry = counts.get(key) ?? { hits: 0, misses: 0 };
      const actual = index < typed.length ? typed.charAt(index) : null;

      if (actual === expected) {
        entry.hits += 1;
      } else {
        entry.misses += 1;
      }

      counts.set(key, entry);
    }
  }

  const stats = new Map<string, KeyStats>();

  for (const [key, { hits, misses }] of counts.entries()) {
    const total = hits + misses;
    stats.set(key, {
      key,
      hits,
      misses,
      total,
      accuracy: total === 0 ? 100 : Math.round((hits / total) * 1000) / 10,
    });
  }

  return stats;
}

export function getWeakestKeys(stats: ReadonlyMap<string, KeyStats>, limit = 5): KeyStats[] {
  return [...stats.values()]
    .filter((entry) => entry.misses > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.misses - a.misses || a.key.localeCompare(b.key))
    .slice(0, limit);
}

/**
 * Generates a deterministic practice text focused on words containing the user's
 * weakest keys from the current vocabulary.
 */
export function buildWeakKeysDrill(
  weakKeys: readonly string[],
  vocabulary: Vocabulary,
  seed: number,
  wordCount = 20,
): string {
  if (weakKeys.length === 0) {
    return '';
  }

  const keySet = new Set(weakKeys.map((k) => k.toLowerCase()));
  const list = getWordList(vocabulary);
  const matching = list.filter((word) => {
    const lower = word.toLowerCase();

    for (const ch of lower) {
      if (keySet.has(ch)) {
        return true;
      }
    }

    return false;
  });

  const pool = matching.length > 0 ? matching : list;
  const random = createRandom(seed);
  const out: string[] = [];

  for (let index = 0; index < wordCount; index += 1) {
    const pick = pool[Math.floor(random() * pool.length)];

    if (pick) {
      out.push(pick);
    }
  }

  return out.join(' ');
}
