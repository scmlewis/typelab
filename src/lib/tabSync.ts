export type SyncTopic = 'settings' | 'history';

const CHANNEL_NAME = 'typelab-sync';

const TAB_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab-${Math.random().toString(36).slice(2, 12)}`;

/**
 * Broadcasts a local storage/IndexedDB mutation to other open TypeLab tabs.
 * Gracefully no-ops in environments without BroadcastChannel.
 */
export function broadcastSync(topic: SyncTopic, sender: string = TAB_ID): void {
  if (typeof BroadcastChannel !== 'function') {
    return;
  }

  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ topic, sender, at: Date.now() });
    channel.close();
  } catch {
    // Multi-tab sync is progressive enhancement; never block local writes.
  }
}

/**
 * Subscribes to mutation events from *other* tabs for a specific topic,
 * ignoring self-originated echoes from the current tab.
 */
export function subscribeSync(topic: SyncTopic, onSync: () => void): () => void {
  if (typeof BroadcastChannel !== 'function') {
    return () => {};
  }

  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);

    channel.onmessage = (event: MessageEvent<unknown>) => {
      const data = event.data;

      if (
        typeof data === 'object' &&
        data !== null &&
        'topic' in data &&
        (data as { topic?: unknown }).topic === topic &&
        (data as { sender?: unknown }).sender !== TAB_ID
      ) {
        onSync();
      }
    };

    return () => {
      channel.close();
    };
  } catch {
    return () => {};
  }
}
