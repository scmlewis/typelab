import { z } from 'zod';

import { DEFAULT_TIMED_CONFIG, DEFAULT_WORDS_CONFIG } from '@/engine/config';
import type { TestConfig } from '@/engine/types';

export const SETTINGS_SCHEMA_VERSION = 6;
export const SETTINGS_STORAGE_KEY = 'typelab.settings';
export const SETTINGS_BACKUP_PREFIX = 'typelab.settings.corrupt.';

const durationSchema = z.union([z.literal(15), z.literal(30), z.literal(60), z.literal(120)]);
const wordCountSchema = z.union([z.literal(10), z.literal(25), z.literal(50), z.literal(100)]);

export const testDefaultsSchema = z.object({
  mode: z.enum(['timed', 'words']),
  durationSeconds: durationSchema,
  wordCount: wordCountSchema,
  language: z.enum(['english', 'spanish', 'french', 'code']),
  vocabulary: z.enum(['english-200', 'english-1k', 'spanish-200', 'french-200', 'code-ts']),
  punctuation: z.boolean(),
  numbers: z.boolean(),
  errorPolicy: z.enum(['free', 'strict', 'no-backspace']),
});

export const themePreferenceSchema = z.enum(['light', 'dark', 'system']);
export const palettePreferenceSchema = z.enum([
  'teal',
  'terracotta',
  'cobalt',
  'plum',
  'amber',
  'serika',
  'nord',
  'botanical',
]);
export const paceCaretModeSchema = z.enum(['off', 'pb', '60', '80', '100', '120']);
export const motionPreferenceSchema = z.enum(['system', 'reduce', 'full']);
export const typingFontFamilySchema = z.enum(['mono', 'sans', 'serif']);
export const typingFontSizeSchema = z.enum(['small', 'medium', 'large']);
export const typingTextWidthSchema = z.enum(['narrow', 'default', 'wide']);
export const caretStyleSchema = z.enum(['line', 'block', 'underline']);
export const soundProfileSchema = z.enum(['soft', 'mechanical', 'typewriter']);

export const caretSettingsSchema = z.object({
  style: caretStyleSchema.default('line'),
  blink: z.boolean().default(true),
});

export const soundSettingsSchema = z.object({
  /** Sounds are opt-in and stay silent until the user enables them. */
  enabled: z.boolean().default(false),
  volume: z.number().min(0).max(1).default(0.5),
  profile: soundProfileSchema.default('soft'),
});

export const appearanceSchema = z.object({
  /** `system` follows the operating-system colour scheme. */
  theme: themePreferenceSchema.default('system'),
  /** Curated WCAG AA accent palette. */
  palette: palettePreferenceSchema.default('teal'),
  /** `system` follows the operating-system reduced-motion setting. */
  motion: motionPreferenceSchema.default('system'),
  fontFamily: typingFontFamilySchema.default('mono'),
  fontSize: typingFontSizeSchema.default('medium'),
  textWidth: typingTextWidthSchema.default('default'),
  caret: caretSettingsSchema.default(() => caretSettingsSchema.parse({})),
  sounds: soundSettingsSchema.default(() => soundSettingsSchema.parse({})),
  /** Dim surrounding chrome while actively typing. */
  focusMode: z.boolean().default(true),
  /** Optional ghost caret gliding at personal best or a fixed WPM target. */
  paceCaret: paceCaretModeSchema.default('off'),
});

export const MAX_PRESETS = 12;
export const PRESET_NAME_MAX_LENGTH = 40;

export const presetSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(PRESET_NAME_MAX_LENGTH),
  defaults: testDefaultsSchema,
});

export const settingsSchema = z.object({
  testDefaults: testDefaultsSchema,
  appearance: appearanceSchema.default(() => appearanceSchema.parse({})),
  /** Named bench setups. Kept in settings so backups carry them. */
  presets: z.array(presetSchema).max(MAX_PRESETS).default([]),
});

export type TestDefaults = z.infer<typeof testDefaultsSchema>;
export type Preset = z.infer<typeof presetSchema>;
export type ThemePreference = z.infer<typeof themePreferenceSchema>;
export type PalettePreference = z.infer<typeof palettePreferenceSchema>;
export type PaceCaretMode = z.infer<typeof paceCaretModeSchema>;
export type MotionPreference = z.infer<typeof motionPreferenceSchema>;
export type TypingFontFamily = z.infer<typeof typingFontFamilySchema>;
export type TypingFontSize = z.infer<typeof typingFontSizeSchema>;
export type TypingTextWidth = z.infer<typeof typingTextWidthSchema>;
export type CaretStyle = z.infer<typeof caretStyleSchema>;
export type CaretSettings = z.infer<typeof caretSettingsSchema>;
export type SoundProfile = z.infer<typeof soundProfileSchema>;
export type SoundSettings = z.infer<typeof soundSettingsSchema>;
export type Appearance = z.infer<typeof appearanceSchema>;
export type AppSettings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: AppSettings = {
  testDefaults: {
    mode: 'timed',
    durationSeconds: 30,
    wordCount: 25,
    language: 'english',
    vocabulary: 'english-200',
    punctuation: false,
    numbers: false,
    errorPolicy: 'free',
  },
  appearance: {
    theme: 'system',
    palette: 'teal',
    motion: 'system',
    fontFamily: 'mono',
    fontSize: 'medium',
    textWidth: 'default',
    caret: { style: 'line', blink: true },
    sounds: { enabled: false, volume: 0.5, profile: 'soft' },
    focusMode: true,
    paceCaret: 'off',
  },
  presets: [],
};

const settingsV1Schema = z.object({
  testDefaults: testDefaultsSchema,
});

const settingsV2Schema = z.object({
  testDefaults: testDefaultsSchema,
  appearance: z.object({ theme: themePreferenceSchema }),
});

const legacySoundV3Schema = z.object({
  enabled: z.boolean(),
  volume: z.number().min(0).max(1),
});

const settingsV3Schema = z.object({
  testDefaults: testDefaultsSchema,
  appearance: z.object({
    theme: themePreferenceSchema,
    fontFamily: typingFontFamilySchema,
    fontSize: typingFontSizeSchema,
    textWidth: typingTextWidthSchema,
    caret: caretSettingsSchema,
    sounds: legacySoundV3Schema,
  }),
});

const settingsV4Schema = z.object({
  testDefaults: testDefaultsSchema,
  appearance: appearanceSchema,
});

const settingsV5Schema = z.object({
  testDefaults: testDefaultsSchema,
  appearance: appearanceSchema,
  presets: z.array(presetSchema).max(MAX_PRESETS).default([]),
});

/**
 * Settings are migrated one version at a time. Unknown versions and invalid
 * payloads return null so the repository can back up and reset instead.
 */
export function migrateSettings(version: number, value: unknown): AppSettings | null {
  if (version === SETTINGS_SCHEMA_VERSION) {
    const current = settingsSchema.safeParse(value);

    return current.success ? current.data : null;
  }

  if (version === 5) {
    const legacy = settingsV5Schema.safeParse(value);

    return legacy.success ? legacy.data : null;
  }

  if (version === 4) {
    const legacy = settingsV4Schema.safeParse(value);

    return legacy.success
      ? {
          testDefaults: legacy.data.testDefaults,
          appearance: legacy.data.appearance,
          presets: [],
        }
      : null;
  }

  if (version === 3) {
    const legacy = settingsV3Schema.safeParse(value);

    return legacy.success
      ? {
          testDefaults: legacy.data.testDefaults,
          appearance: appearanceSchema.parse({
            ...legacy.data.appearance,
            motion: 'system',
          }),
          presets: [],
        }
      : null;
  }

  if (version === 2) {
    const legacy = settingsV2Schema.safeParse(value);

    return legacy.success
      ? {
          testDefaults: legacy.data.testDefaults,
          appearance: appearanceSchema.parse({ theme: legacy.data.appearance.theme }),
          presets: [],
        }
      : null;
  }

  if (version === 1) {
    const legacy = settingsV1Schema.safeParse(value);

    return legacy.success
      ? {
          testDefaults: legacy.data.testDefaults,
          appearance: appearanceSchema.parse({}),
          presets: [],
        }
      : null;
  }

  return null;
}

export function toTestConfig(settings: AppSettings, seed: number): TestConfig {
  return configFromDefaults(settings.testDefaults, seed);
}

/** Build a runnable config from a saved bench setup. */
export function configFromDefaults(defaults: TestDefaults, seed: number): TestConfig {
  if (defaults.mode === 'timed') {
    return {
      ...DEFAULT_TIMED_CONFIG,
      durationSeconds: defaults.durationSeconds,
      language: defaults.language,
      vocabulary: defaults.vocabulary,
      punctuation: defaults.punctuation,
      numbers: defaults.numbers,
      errorPolicy: defaults.errorPolicy,
      seed,
    };
  }

  return {
    ...DEFAULT_WORDS_CONFIG,
    wordCount: defaults.wordCount,
    language: defaults.language,
    vocabulary: defaults.vocabulary,
    punctuation: defaults.punctuation,
    numbers: defaults.numbers,
    errorPolicy: defaults.errorPolicy,
    seed,
  };
}

/**
 * Only timed and word-count configs map onto saved defaults. Quote and custom
 * runs carry per-test text, so changing them must not rewrite the bench setup.
 */
export function testDefaultsFromConfig(config: TestConfig): TestDefaults | null {
  if (config.mode !== 'timed' && config.mode !== 'words') {
    return null;
  }

  return {
    mode: config.mode,
    durationSeconds: config.durationSeconds ?? DEFAULT_SETTINGS.testDefaults.durationSeconds,
    wordCount: config.wordCount ?? DEFAULT_SETTINGS.testDefaults.wordCount,
    language: config.language,
    vocabulary: config.vocabulary,
    punctuation: config.punctuation,
    numbers: config.numbers,
    errorPolicy: config.errorPolicy,
  };
}
