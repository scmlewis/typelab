import { describe, expect, it } from 'vitest';

import { formatDailyKey, getDailyChallengeConfig } from '@/features/typing/dailyChallenge';

describe('dailyChallenge', () => {
  it('formats a local YYYY-MM-DD key', () => {
    const date = new Date(2026, 11, 29);

    expect(formatDailyKey(date)).toBe('2026-12-29');
  });

  it('produces identical deterministic configs for the same calendar day', () => {
    const morning = getDailyChallengeConfig(new Date(2026, 11, 29, 8, 0));
    const evening = getDailyChallengeConfig(new Date(2026, 11, 29, 23, 59));
    const nextDay = getDailyChallengeConfig(new Date(2026, 11, 30, 0, 1));

    expect(morning).toEqual(evening);
    expect(morning.seed).not.toBe(nextDay.seed);
    expect(morning.mode).toBe('timed');
    expect(morning.vocabulary).toBe('english-1k');
    expect(morning.punctuation).toBe(true);
  });
});
