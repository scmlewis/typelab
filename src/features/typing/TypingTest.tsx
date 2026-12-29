import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';

import { getCategoryKey, getComparableCategoryKey } from '@/engine/config';
import { getQuoteById, pickQuote } from '@/engine/content/quotes';
import { generatePrompt } from '@/engine/prompt';
import { isDegenerateResult } from '@/engine/scoring';
import type { CustomTestConfig, Prompt, TestConfig } from '@/engine/types';
import { getTypelabDatabase } from '@/features/history/typelabDatabase';
import { LocalResultRepository } from '@/features/history/resultRepository';
import { CommandPalette } from '@/features/typing/CommandPalette';
import { CustomTextPanel } from '@/features/typing/CustomTextPanel';
import { getDailyChallengeConfig } from '@/features/typing/dailyChallenge';
import { analyzeKeyAccuracy, buildWeakKeysDrill } from '@/features/typing/keyAnalytics';
import { LiveStats } from '@/features/typing/LiveStats';
import { buildMissedWordsDrill, extractMissedWords } from '@/features/typing/missedWords';
import { ResultPanel, type BenchComparison } from '@/features/typing/ResultPanel';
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
  const { settings, updateTestDefaults, updateAppearance } = useSettings();
  const repository = useMemo(() => new LocalResultRepository(getTypelabDatabase()), []);
  const [session, setSession] = useState<TestSession>(() =>
    createSession(toTestConfig(settings, randomSeed())),
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [comparison, setComparison] = useState<BenchComparison>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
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

  const startDailyChallenge = useCallback(() => {
    setCustomOpen(false);
    const dailyConfig = getDailyChallengeConfig();
    const prompt = promptFor(dailyConfig);

    setSession({
      config: dailyConfig,
      prompt,
      store: new TypingStore({ config: dailyConfig, prompt }),
    });
  }, []);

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
      setComparison(null);
      return;
    }

    let cancelled = false;
    setSaveState('saving');
    setComparison(null);

    if (typeof navigator.storage?.persist === 'function') {
      void navigator.storage.persist().catch(() => {
        // Persistence is best-effort; the run is still saved normally.
      });
    }

    repository
      .save(result)
      .then(async () => {
        if (cancelled) {
          return;
        }

        setSaveState('saved');

        if (
          result.testMode !== 'custom' &&
          !isDegenerateResult(result) &&
          getComparableCategoryKey(result.configuration) !== null
        ) {
          const best = await repository.getPersonalBest(getCategoryKey(result.configuration));

          if (!cancelled && best !== null) {
            setComparison(
              best.id === result.id
                ? { kind: 'best' }
                : {
                    kind: 'behind',
                    gap: Math.max(0, Number((best.netWpm - result.netWpm).toFixed(1))),
                    bestNetWpm: best.netWpm,
                  },
            );
          }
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

  // Only tick while a run is actively recording; avoid idle rAF loops.
  useEffect(() => {
    if (status !== 'running' || typeof requestAnimationFrame !== 'function') {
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
  }, [session.store, status]);

  // Focus mode: dim surrounding chrome while actively typing, restoring on pointer move.
  useEffect(() => {
    const root = document.documentElement;

    if (status !== 'running' || !settings.appearance.focusMode || paletteOpen) {
      root.removeAttribute('data-focus-active');
      return;
    }

    root.setAttribute('data-focus-active', 'true');

    const onPointerMove = () => {
      root.removeAttribute('data-focus-active');
    };

    const onKeyDown = () => {
      root.setAttribute('data-focus-active', 'true');
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      root.removeAttribute('data-focus-active');
    };
  }, [paletteOpen, settings.appearance.focusMode, status]);

  useEffect(() => {
    let lastTabAt = 0;

    const handler = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (paletteOpen) {
        return;
      }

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
  }, [nextTest, paletteOpen]);

  const terminal = status === 'completed' || status === 'failed' || status === 'cancelled';
  const quote = session.config.mode === 'quote' ? getQuoteById(session.config.quoteId) : null;
  const missedWords = useMemo(
    () =>
      terminal && result !== null ? extractMissedWords(session.store.getState().snapshot) : [],
    [result, session.store, terminal],
  );
  const keyStats = useMemo(
    () =>
      terminal && result !== null
        ? analyzeKeyAccuracy(session.store.getState().snapshot)
        : undefined,
    [result, session.store, terminal],
  );

  const practiceMissedWords = useCallback(() => {
    const drill = buildMissedWordsDrill(missedWords);

    if (drill.length > 0) {
      startCustomText(drill);
    }
  }, [missedWords, startCustomText]);

  const trainWeakKeys = useCallback(
    (keys: string[]) => {
      const drill = buildWeakKeysDrill(keys, session.config.vocabulary, randomSeed());

      if (drill.length > 0) {
        startCustomText(drill);
      }
    },
    [session.config.vocabulary, startCustomText],
  );

  return (
    <div className="mt-6 rounded-card border border-line bg-surface p-5 shadow-card sm:mt-8 sm:p-8">
      <div className="focus-dim">
        <TestToolbar
          config={session.config}
          displayMode={customOpen ? 'custom' : session.config.mode}
          disabled={status === 'running'}
          onChange={changeConfig}
          onCustomText={() => {
            setCustomOpen(true);
          }}
          onDailyChallenge={startDailyChallenge}
          onRestart={nextTest}
          presets={settings.presets}
          onApplyPreset={(preset) => {
            changeConfig(configFromDefaults(preset.defaults, session.config.seed));
          }}
        />
      </div>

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
          <ResultPanel
            comparison={comparison}
            keyStats={keyStats}
            missedWords={missedWords}
            onNext={nextTest}
            onPracticeMissed={practiceMissedWords}
            onRepeat={repeatTest}
            onTrainWeakKeys={trainWeakKeys}
            result={result}
            status={status}
          />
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
            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-xs leading-5 text-danger"
              role="alert"
            >
              <span>{saveError}</span>
              <Link className="font-medium underline underline-offset-4" to="/settings#backup">
                Export backup now
              </Link>
            </div>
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

      <div className="focus-dim mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-4 text-xs leading-5 text-ink-muted">
        <p>
          {customOpen
            ? 'Esc closes this panel. Tab moves focus.'
            : 'Tab moves focus. Esc ends the run. Tab + Enter or Ctrl + Enter restarts with the same settings.'}
        </p>
        <button
          className="inline-flex items-center gap-1.5 rounded-lg border border-line/80 px-2 py-1 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-ink-muted transition-colors hover:border-ink/40 hover:text-ink"
          onClick={() => {
            setPaletteOpen(true);
          }}
          type="button"
        >
          <span>Commands</span>
          <kbd className="text-ink">Ctrl K</kbd>
        </button>
      </div>

      <CommandPalette
        appearance={settings.appearance}
        config={session.config}
        onApplyPreset={(preset) => {
          changeConfig(configFromDefaults(preset.defaults, session.config.seed));
        }}
        onChangeConfig={changeConfig}
        onClose={() => {
          setPaletteOpen(false);
        }}
        onDailyChallenge={startDailyChallenge}
        onOpenCustomText={() => {
          setCustomOpen(true);
        }}
        onRepeat={repeatTest}
        onRestart={nextTest}
        onUpdateAppearance={(patch) => {
          void updateAppearance(patch);
        }}
        open={paletteOpen}
        presets={settings.presets}
      />
    </div>
  );
}
