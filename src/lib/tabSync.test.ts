import { describe, expect, it, vi } from 'vitest';

import { broadcastSync, subscribeSync } from '@/lib/tabSync';

describe('tabSync', () => {
  it('delivers messages from other tabs and ignores same-tab echoes', () => {
    const listeners = new Set<(event: MessageEvent) => void>();

    class FakeBroadcastChannel {
      onmessage: ((event: MessageEvent) => void) | null = null;

      constructor() {
        listeners.add((event) => {
          this.onmessage?.(event);
        });
      }

      postMessage(data: unknown) {
        const event = { data } as MessageEvent;
        for (const listener of listeners) {
          listener(event);
        }
      }

      close() {
        // No-op in fake.
      }
    }

    vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel);

    const onHistory = vi.fn();
    const onSettings = vi.fn();
    const unsubHistory = subscribeSync('history', onHistory);
    const unsubSettings = subscribeSync('settings', onSettings);

    // Same-tab broadcast should be ignored.
    broadcastSync('history');
    expect(onHistory).not.toHaveBeenCalled();

    // Another tab's broadcast should be delivered.
    broadcastSync('history', 'other-tab-id');
    expect(onHistory).toHaveBeenCalledTimes(1);
    expect(onSettings).not.toHaveBeenCalled();

    unsubHistory();
    unsubSettings();
    vi.unstubAllGlobals();
  });
});
