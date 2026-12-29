import { DEFAULT_TIMED_CONFIG } from '@/engine/config';
import type { TimedTestConfig } from '@/engine/types';

/** Formats a Date as local YYYY-MM-DD so the daily bench rolls over at local midnight. */
export function formatDailyKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/** Deterministic FNV-1a 32-bit hash turning a YYYY-MM-DD key into a PRNG seed. */
export function hashDailyKey(dailyKey: string): number {
  let hash = 0x811c9dc5;

  for (let index = 0; index < dailyKey.length; index += 1) {
    hash ^= dailyKey.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return hash >>> 0;
}

/**
 * Builds today's deterministic Daily Bench configuration. Everyone opening
 * TypeLab on the same calendar day receives the exact same prompt with zero server.
 */
export function getDailyChallengeConfig(date: Date = new Date()): TimedTestConfig {
  const key = formatDailyKey(date);

  return {
    ...DEFAULT_TIMED_CONFIG,
    durationSeconds: 30,
    language: 'english',
    vocabulary: 'english-1k',
    punctuation: true,
    numbers: false,
    errorPolicy: 'free',
    seed: hashDailyKey(`typelab-daily:${key}`),
  };
}
