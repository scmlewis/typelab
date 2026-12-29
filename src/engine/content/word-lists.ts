import { CODE_TS } from '@/engine/content/code-ts';
import { ENGLISH_1K } from '@/engine/content/english-1k';
import { ENGLISH_200 } from '@/engine/content/english-200';
import { FRENCH_200 } from '@/engine/content/french-200';
import { SPANISH_200 } from '@/engine/content/spanish-200';
import type { Language, Vocabulary } from '@/engine/types';

export interface VocabularyOption {
  value: Vocabulary;
  language: Language;
  label: string;
  shortLabel: string;
}

export const VOCABULARY_OPTIONS: readonly VocabularyOption[] = [
  { value: 'english-200', language: 'english', label: 'English · Top 200', shortLabel: 'Top 200' },
  {
    value: 'english-1k',
    language: 'english',
    label: 'English · Top 1,000',
    shortLabel: 'Top 1,000',
  },
  {
    value: 'spanish-200',
    language: 'spanish',
    label: 'Español · Top 200',
    shortLabel: 'Español 200',
  },
  {
    value: 'french-200',
    language: 'french',
    label: 'Français · Top 200',
    shortLabel: 'Français 200',
  },
  { value: 'code-ts', language: 'code', label: 'Code · TypeScript', shortLabel: 'Code (TS)' },
];

export const WORD_LISTS: Record<Vocabulary, readonly string[]> = {
  'english-200': ENGLISH_200,
  'english-1k': ENGLISH_1K,
  'spanish-200': SPANISH_200,
  'french-200': FRENCH_200,
  'code-ts': CODE_TS,
};

export function getWordList(vocabulary: Vocabulary): readonly string[] {
  return WORD_LISTS[vocabulary];
}

export function languageForVocabulary(vocabulary: Vocabulary): Language {
  const match = VOCABULARY_OPTIONS.find((option) => option.value === vocabulary);
  return match ? match.language : 'english';
}

export function labelForVocabulary(vocabulary: Vocabulary): string {
  const match = VOCABULARY_OPTIONS.find((option) => option.value === vocabulary);
  return match ? match.label : 'English · Top 200';
}
