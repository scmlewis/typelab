import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';

import { getQuoteById, pickQuote } from '@/engine/content/quotes';
import { generatePrompt } from '@/engine/prompt';
import type { CustomTestConfig, Prompt, TestConfig } from '@/engine/types';
import { getTypelabDatabase } from '@/features/history/typelabDatabase';
import { LocalResultRepository } from '@/features/history/resultRepository';
import { CustomTextPanel } from '@/features/typing/CustomTextPanel';
import { LiveStats } from '@/features/typing/LiveStats';
import { ResultPanel } from '@/features/typing/ResultPanel';
import { TestToolbar } from '@/features/typing/TestToolbar';
import { TypingSurface } from '@/features/typing/TypingSurface';
import { TypingStore } from '@/features/typing/typingStore';
import { useTypingSelector } from '@/features/typing/useTypingSelector';
import {
  toTestConfig,
  testDefaultsFromConfig,
  configFromDefaults,
} from '@/features/settings/settings';
import { useSettings } from '@/features/settings/settingsContext';

interface TestSession {
  config: TestConfig;
  prompt: Prompt;
  store: TypingStore;
}

function createSession(config: TestConfig): TestSession {
  const resolved = ensureKnownQuote(config);
  const prompt = promptFor(resolved);

  return {
    config: resolved,
    prompt,
    store: new TypingStore({ config: resolved, prompt }),
  };
}

function promptFor(config: TestConfig): Prompt {
  if (config.mode !== 'quote') {
    return generatePrompt(config);
  }

  const quote = getQuoteById(config.quoteId);

  if (quote === null) {
    throw new Error(`Unknown quote: ${config.quoteId}`);
  }

  return generatePrompt(config, { quoteText: quote.text });
}

/** Imported or stale configs may name a quote that no longer exists. */
function ensureKnownQuote(config: TestConfig): TestConfig {
  if (config.mode !== 'quote' || getQuoteById(config.quoteId) !== null) {
    return config;
  }

  return { ...config, quoteId: pickQuote(config.seed).id };
}

function randomSeed(): number {
  return Math.floor(Math.random() * 0x1_0000_0000) >>> 0;
}

function withFreshSeed(config: TestConfig): TestConfig {
  const seed = randomSeed();

  if (config.mode === 'quote') {
    return { ...config, seed, quoteId: pickQuote(seed, config.quoteId).id };
  }

  return { ...config, seed };
}

export function TypingTest() {
  const { settings, updateTestDefaults } = useSettings();
  const repository = useMemo(() => new LocalResultRepository(getTypelabDatabase()), []);
  const [session, setSession] = useState<TestSession>(() =>
    createSession(toTestConfig(settings, randomSeed())),
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [customOpen, setCustomOpen] = useState(false);
  const status = useTypingSelector(session.store, (state) => state.snapshot.status);
  const result = useTypingSelector(session.store, (state) => state.result);

  const launch = useCallback((nextConfig: TestConfig, existingPrompt?: Prompt) => {
    const config =
      existingPrompt === undefined ? withFreshSeed(ensureKnownQuote(nextConfig)) : nextConfig;
    const prompt = existingPrompt ?? promptFor(config);

    setSession({
      config,
      prompt,
      store: new TypingStore({ config, prompt }),
    });
  }, []);

  const nextTest = useCallback(() => {
    launch(session.config);
  }, [launch, session.config]);

  const repeatTest = useCallback(() => {
    launch(session.config, session.prompt);
  }, [launch, session.config, session.prompt]);

  const changeConfig = useCallback(
    (nextConfig: TestConfig) => {
      setCustomOpen(false);
      launch(nextConfig);

      const defaults = testDefaultsFromConfig(nextConfig);

      if (defaults) {
        void updateTestDefaults(defaults);
      }
    },
    [launch, updateTestDefaults],
  );

  const startCustomText = useCallback(
    (customText: string) => {
      const base = session.config;
      const config: CustomTestConfig = {
        language: base.language,
        vocabulary: base.vocabulary,
        punctuation: base.punctuation,
        numbers: base.numbers,
        errorPolicy: base.errorPolicy,
        seed: base.seed,
        mode: 'custom',
        durationSeconds: null,
        wordCount: null,
        quoteId: null,
        customText,
      };

      changeConfig(config);
    },
    [changeConfig, session.config],
  );

  useEffect(() => {
    if (result === null) {
      setSaveError(null);
      setSaveState('idle');
      return;
    }

    let cancelled = false;
    setSaveState('saving');

    if (typeof navigator.storage?.persist === 'function') {
      void navigator.storage.persist().catch(() => {
        // Persistence is best-effort; the run is still saved normally.
      });
    }

    repository
      .save(result)
      .then(() => {
        if (!cancelled) {
          setSaveState('saved');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSaveState('error');
          setSaveError(
            'This run could not be saved to local history. Browser storage may be full or blocked.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [repository, result]);

  useEffect(() => {
    if (typeof requestAnimationFrame !== 'function') {
      return;
    }

    const store = session.store;
    let frame = requestAnimationFrame(function loop() {
      store.tick();
      frame = requestAnimationFrame(loop);
    });

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [session.store]);

  useEffect(() => {
    let lastTabAt = 0;

    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        lastTabAt = Date.now();
        return;
      }

      if (
        ((event.ctrlKey || event.metaKey) && event.key === 'Enter') ||
        (event.key === 'Enter' && Date.now() - lastTabAt < 1000)
      ) {
        event.preventDefault();
        nextTest();
      }
    };

    window.addEventListener('keydown', handler);

    return () => {
      window.removeEventListener('keydown', handler);
    };
  }, [nextTest]);

  const terminal = status === 'completed' || status === 'failed' || status === 'cancelled';
  const quote = session.config.mode === 'quote' ? getQuoteById(session.config.quoteId) : null;

  return (
    <div className="mt-6 rounded-card border border-line bg-surface p-5 shadow-card sm:mt-8 sm:p-8">
      <TestToolbar
        config={session.config}
        displayMode={customOpen ? 'custom' : session.config.mode}
        disabled={status === 'running'}
        onChange={changeConfig}
        onCustomText={() => {
          setCustomOpen(true);
        }}
        onRestart={nextTest}
        presets={settings.presets}
        onApplyPreset={(preset) => {
          changeConfig(configFromDefaults(preset.defaults, session.config.seed));
        }}
      />

      {customOpen ? (
        <CustomTextPanel
          initialText={session.config.mode === 'custom' ? session.config.customText : ''}
          onCancel={() => {
            setCustomOpen(false);
          }}
          onStart={startCustomText}
        />
      ) : terminal ? (
        <>
          <ResultPanel onNext={nextTest} onRepeat={repeatTest} result={result} status={status} />
          {result ? (
            <div
              aria-live="polite"
              className="mt-4 flex flex-wrap items-center gap-3 text-xs text-ink-muted"
              data-save-status={saveState}
              data-testid="save-status"
            >
              {saveState === 'saving' ? <span>Saving to local history…</span> : null}
              {saveState === 'saved' ? (
                <>
                  <span>Saved to local history.</span>
                  <Link className="font-medium underline underline-offset-4" to="/history">
                    View history
                  </Link>
                </>
              ) : null}
            </div>
          ) : null}
          {saveError ? (
            <p
              className="mt-4 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-xs leading-5 text-danger"
              role="alert"
            >
              {saveError}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <LiveStats config={session.config} store={session.store} />
          <TypingSurface appearance={settings.appearance} store={session.store} />
          {quote ? (
            <p
              className="mt-5 text-right font-display text-sm leading-6 text-ink-muted"
              data-testid="quote-source"
            >
              <cite>{quote.source}</cite> · {quote.author}
            </p>
          ) : null}
        </>
      )}

      <p className="mt-6 border-t border-line/70 pt-4 text-xs leading-5 text-ink-muted">
        {customOpen
          ? 'Esc closes this panel. Tab moves focus.'
          : 'Tab moves focus. Esc ends the run. Tab + Enter or Ctrl + Enter restarts with the same settings.'}
      </p>
    </div>
  );
}
