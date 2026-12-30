import { describe, expect, it } from 'vitest';

import { DEFAULT_TIMED_CONFIG, DEFAULT_WORDS_CONFIG } from '@/engine/config';
import {
  DEFAULT_SETTINGS,
  migrateSettings,
  SETTINGS_SCHEMA_VERSION,
  settingsSchema,
  testDefaultsFromConfig,
  toTestConfig,
} from '@/features/settings/settings';

describe('settings schema', () => {
  it('defaults validate', () => {
    expect(settingsSchema.parse(DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });

  it('adds appearance defaults to a payload written before appearance existed', () => {
    expect(settingsSchema.parse({ testDefaults: DEFAULT_SETTINGS.testDefaults })).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it('fills typography, caret, and sound defaults into an older appearance payload', () => {
    const parsed = settingsSchema.parse({
      ...DEFAULT_SETTINGS,
      appearance: { theme: 'dark' },
    });

    expect(parsed.appearance).toEqual({
      theme: 'dark',
      palette: 'teal',
      motion: 'system',
      fontFamily: 'mono',
      fontSize: 'medium',
      textWidth: 'default',
      caret: { style: 'line', blink: true },
      sounds: { enabled: false, volume: 0.5, profile: 'soft' },
      focusMode: true,
      paceCaret: 'off',
    });
  });

  it('rejects unsupported typography and caret values', () => {
    expect(
      settingsSchema.safeParse({
        ...DEFAULT_SETTINGS,
        appearance: { ...DEFAULT_SETTINGS.appearance, fontFamily: 'comic' },
      }).success,
    ).toBe(false);

    expect(
      settingsSchema.safeParse({
        ...DEFAULT_SETTINGS,
        appearance: {
          ...DEFAULT_SETTINGS.appearance,
          caret: { style: 'beam', blink: true },
        },
      }).success,
    ).toBe(false);

    expect(
      settingsSchema.safeParse({
        ...DEFAULT_SETTINGS,
        appearance: { ...DEFAULT_SETTINGS.appearance, motion: 'sometimes' },
      }).success,
    ).toBe(false);
  });

  it('clamps sound volume to the audible range', () => {
    expect(
      settingsSchema.safeParse({
        ...DEFAULT_SETTINGS,
        appearance: {
          ...DEFAULT_SETTINGS.appearance,
          sounds: { enabled: true, volume: 1.4 },
        },
      }).success,
    ).toBe(false);
  });

  it('rejects unsupported durations and word counts', () => {
    expect(
      settingsSchema.safeParse({
        ...DEFAULT_SETTINGS,
        testDefaults: { ...DEFAULT_SETTINGS.testDefaults, durationSeconds: 45 },
      }).success,
    ).toBe(false);

    expect(
      settingsSchema.safeParse({
        ...DEFAULT_SETTINGS,
        testDefaults: { ...DEFAULT_SETTINGS.testDefaults, wordCount: 20 },
      }).success,
    ).toBe(false);
  });

  it('strips unknown keys instead of failing', () => {
    const parsed = settingsSchema.parse({
      ...DEFAULT_SETTINGS,
      futureOption: true,
      testDefaults: { ...DEFAULT_SETTINGS.testDefaults, unknown: 'x' },
    });

    expect(parsed).toEqual(DEFAULT_SETTINGS);
  });

  it('adds an empty preset list to settings written before presets existed', () => {
    const withoutPresets = {
      testDefaults: DEFAULT_SETTINGS.testDefaults,
      appearance: DEFAULT_SETTINGS.appearance,
    };

    expect(settingsSchema.parse(withoutPresets).presets).toEqual([]);
  });

  it('validates preset names and the preset limit', () => {
    const preset = {
      id: 'preset-1',
      name: 'Warm-up',
      defaults: DEFAULT_SETTINGS.testDefaults,
    };

    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, presets: [preset] }).success).toBe(true);
    expect(
      settingsSchema.safeParse({ ...DEFAULT_SETTINGS, presets: [{ ...preset, name: '   ' }] })
        .success,
    ).toBe(false);
    expect(
      settingsSchema.safeParse({
        ...DEFAULT_SETTINGS,
        presets: Array.from({ length: 13 }, (_, index) => ({ ...preset, id: `preset-${index}` })),
      }).success,
    ).toBe(false);
  });
});

describe('settings migration', () => {
  it('migrates version 1 by adding appearance defaults', () => {
    const legacy = { testDefaults: DEFAULT_SETTINGS.testDefaults };

    expect(migrateSettings(1, legacy)).toEqual(DEFAULT_SETTINGS);
    expect(SETTINGS_SCHEMA_VERSION).toBe(6);
  });

  it('migrates version 2 by adding typography, caret, and sound defaults', () => {
    const legacy = {
      testDefaults: {
        ...DEFAULT_SETTINGS.testDefaults,
        mode: 'words',
        wordCount: 50,
      },
      appearance: { theme: 'dark' },
    };

    expect(migrateSettings(2, legacy)).toEqual({
      ...DEFAULT_SETTINGS,
      testDefaults: legacy.testDefaults,
      appearance: { ...DEFAULT_SETTINGS.appearance, theme: 'dark' },
    });
  });

  it('rejects a version 2 payload with an unknown theme', () => {
    expect(
      migrateSettings(2, {
        testDefaults: DEFAULT_SETTINGS.testDefaults,
        appearance: { theme: 'sepia' },
      }),
    ).toBeNull();
  });

  it('migrates version 3 by adding a system motion preference', () => {
    const legacy = {
      testDefaults: DEFAULT_SETTINGS.testDefaults,
      appearance: {
        theme: 'dark',
        fontFamily: 'serif',
        fontSize: 'large',
        textWidth: 'wide',
        caret: { style: 'block', blink: false },
        sounds: { enabled: true, volume: 0.6 },
      },
    };

    expect(migrateSettings(3, legacy)).toEqual({
      testDefaults: DEFAULT_SETTINGS.testDefaults,
      appearance: {
        ...legacy.appearance,
        theme: 'dark',
        palette: 'teal',
        motion: 'system',
        sounds: { enabled: true, volume: 0.6, profile: 'soft' },
        focusMode: true,
        paceCaret: 'off',
      },
      presets: [],
    });
  });

  it('migrates version 4 by starting an empty preset list', () => {
    const legacy = {
      testDefaults: { ...DEFAULT_SETTINGS.testDefaults, mode: 'words', wordCount: 25 },
      appearance: { ...DEFAULT_SETTINGS.appearance, theme: 'dark', motion: 'reduce' },
    };

    expect(migrateSettings(4, legacy)).toEqual({ ...legacy, presets: [] });
  });

  it('accepts current settings unchanged', () => {
    expect(migrateSettings(SETTINGS_SCHEMA_VERSION, DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });

  it('rejects unknown versions and invalid legacy payloads', () => {
    expect(migrateSettings(0, DEFAULT_SETTINGS)).toBeNull();
    expect(migrateSettings(1, { testDefaults: {} })).toBeNull();
  });
});

describe('test defaults', () => {
  it('builds a timed config with the supplied seed', () => {
    const config = toTestConfig(
      {
        ...DEFAULT_SETTINGS,
        testDefaults: {
          ...DEFAULT_SETTINGS.testDefaults,
          mode: 'timed',
          durationSeconds: 60,
          punctuation: true,
          numbers: true,
        },
      },
      42,
    );

    expect(config).toEqual({
      ...DEFAULT_TIMED_CONFIG,
      durationSeconds: 60,
      punctuation: true,
      numbers: true,
      seed: 42,
    });
  });

  it('builds a word-count config with the supplied seed', () => {
    const config = toTestConfig(
      {
        ...DEFAULT_SETTINGS,
        testDefaults: {
          ...DEFAULT_SETTINGS.testDefaults,
          mode: 'words',
          wordCount: 100,
          vocabulary: 'english-1k',
        },
      },
      7,
    );

    expect(config).toEqual({
      ...DEFAULT_WORDS_CONFIG,
      wordCount: 100,
      vocabulary: 'english-1k',
      seed: 7,
    });
  });

  it('extracts comparable defaults from an active config', () => {
    expect(
      testDefaultsFromConfig({
        ...DEFAULT_TIMED_CONFIG,
        durationSeconds: 120,
        errorPolicy: 'strict',
      }),
    ).toEqual({
      mode: 'timed',
      durationSeconds: 120,
      wordCount: DEFAULT_SETTINGS.testDefaults.wordCount,
      language: 'english',
      vocabulary: 'english-200',
      punctuation: false,
      numbers: false,
      errorPolicy: 'strict',
    });
  });

  it('does not extract defaults from quote or custom configs', () => {
    expect(
      testDefaultsFromConfig({
        ...DEFAULT_TIMED_CONFIG,
        mode: 'quote',
        durationSeconds: null,
        quoteId: 'quote-1',
      }),
    ).toBeNull();
  });
});
