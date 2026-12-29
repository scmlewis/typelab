import type { EngineSnapshot } from '@/engine/types';

/**
 * Extracts unique target words that had at least one mistyped, extra, or missed
 * character during the run, preserving the order in which they appeared.
 */
export function extractMissedWords(snapshot: EngineSnapshot): string[] {
  const seen = new Set<string>();
  const missed: string[] = [];

  const limit = Math.min(snapshot.prompt.words.length, snapshot.typedInputs.length);

  for (let index = 0; index < limit; index += 1) {
    const target = snapshot.prompt.words[index];
    const typed = snapshot.typedInputs[index] ?? '';

    if (!target) {
      continue;
    }

    // Ignore untouched trailing words beyond what the user reached.
    if (index > snapshot.activeWordIndex && typed.length === 0) {
      continue;
    }

    // Ignore the final active word if the user never typed anything into it.
    if (index === snapshot.activeWordIndex && typed.length === 0) {
      continue;
    }

    if (typed !== target && !seen.has(target)) {
      seen.add(target);
      missed.push(target);
    }
  }

  return missed;
}

/**
 * Builds a focused custom-text drill from missed words. When only a few words
 * were missed, repeats the list so the drill feels substantial enough to warm up.
 */
export function buildMissedWordsDrill(words: readonly string[], minWords = 12): string {
  if (words.length === 0) {
    return '';
  }

  const out: string[] = [];

  while (out.length < Math.max(words.length, minWords)) {
    for (const word of words) {
      out.push(word);
      if (out.length >= Math.max(words.length, minWords)) {
        break;
      }
    }
  }

  return out.join(' ');
}
