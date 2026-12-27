import { ExtractionConfig } from '../types';

// Persian letters set (including Alef with Madda and Hamza variations)
export const PERSIAN_LETTERS_REGEX = /^[آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیئء\u200C]+$/;
export const PERSIAN_ONLY_CHARS_REGEX = /[آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیئء]/g;

// Diacritics regex: Fatha, Damma, Kasra, Tanwins, Shadda, Sukun, Superscript Alef, Tatweel
const DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;

// Persian, Arabic and English digits regex
const DIGITS_REGEX = /[0-9\u06F0-\u06F9\u0660-\u0669]/g;

// Word delimiters: Whitespace, punctuation, quotes, brackets, control characters, English letters, symbols
// Note: ZWNJ (\u200C) is intentionally NOT in the delimiter list so internal ZWNJs are preserved
export const WORD_DELIMITERS_REGEX = /[\s\r\n\t\f\v,،.؛;:!؟?«»"'/\\|()[\]{}<>_\-—–+*&%$#@^~`=]+/g;

/**
 * Normalizes Persian text according to specified rules:
 * - Converts Arabic Yeh (ي, ى) to Persian Yeh (ی)
 * - Converts Arabic Kaf (ك, ک) to Persian Keheh (ک)
 * - Converts ۀ to ه and ة to ه
 * - Converts Alef with Hamza (أ, إ, ٱ) to standard Alef (ا)
 * - Removes diacritics / harakat and tatweel
 * - Cleans and normalizes ZWNJ (Zero Width Non-Joiner)
 */
export function normalizePersianText(text: string, config?: Partial<ExtractionConfig>): string {
  if (!text) return '';

  let normalized = text;

  // 1. Remove diacritics / harakat & tatweel
  if (config?.removeDiacritics !== false) {
    normalized = normalized.replace(DIACRITICS_REGEX, '');
  }

  // 2. Normalize Arabic letters to Persian
  if (config?.normalizeArabicLetters !== false) {
    normalized = normalized
      .replace(/[\u064A\u0649]/g, 'ی') // ي, ى -> ی
      .replace(/[\u0643\u06AA]/g, 'ک') // ك, ڬ -> ک
      .replace(/[\u06C0\u0629]/g, 'ه') // ۀ, ة -> ه
      .replace(/[\u0623\u0625\u0671]/g, 'ا'); // أ, إ, ٱ -> ا
  }

  // 3. Remove digits if enabled
  if (config?.removeNumbers) {
    normalized = normalized.replace(DIGITS_REGEX, ' ');
  }

  // 4. Manage ZWNJ (Zero Width Non-Joiner)
  const zwnjMode = config?.manageZWNJ || 'preserve_internal';
  if (zwnjMode === 'remove_all') {
    normalized = normalized.replace(/\u200C/g, '');
  } else if (zwnjMode === 'space') {
    normalized = normalized.replace(/\u200C/g, ' ');
  } else {
    // preserve_internal: collapse multiple ZWNJs and clean outer ZWNJs later in word trimming
    normalized = normalized.replace(/\u200C{2,}/g, '\u200C');
  }

  return normalized;
}

/**
 * Trims leading/trailing ZWNJ and spaces from an individual word
 */
export function cleanWord(rawWord: string): string {
  if (!rawWord) return '';
  return rawWord
    .replace(/^[\s\u200C]+/, '')
    .replace(/[\s\u200C]+$/, '');
}

/**
 * Calculates Persian letter count strictly by counting Persian alphabet characters,
 * NOT byte count or string length (excludes ZWNJ, spaces, etc.)
 */
export function countPersianLetters(word: string): number {
  if (!word) return 0;
  const matches = word.match(PERSIAN_ONLY_CHARS_REGEX);
  return matches ? matches.length : 0;
}

/**
 * Validates if the string consists strictly of valid Persian characters and internal ZWNJ
 */
export function isValidPersianWord(word: string): boolean {
  if (!word) return false;
  return PERSIAN_LETTERS_REGEX.test(word);
}

export interface ChunkTokenizeResult {
  validWords: string[];
  totalScanned: number;
  acceptedCount: number;
  shortCount: number;
  invalidCharsCount: number;
  carryOverText: string;
}

/**
 * Tokenizes a chunk of text, preserving words that span across chunk boundaries
 */
export function tokenizeChunk(
  chunkText: string,
  config: ExtractionConfig,
  isLastChunk: boolean = false
): ChunkTokenizeResult {
  let textToProcess = chunkText;
  let carryOverText = '';

  // If not the last chunk, find the last delimiter to avoid splitting a word
  if (!isLastChunk && chunkText.length > 0) {
    // Find the last occurrence of any delimiter
    let lastDelimIndex = -1;
    // Check backwards from the end of chunk
    for (let i = chunkText.length - 1; i >= 0; i--) {
      const char = chunkText[i];
      // Delimiters include spaces, newlines, commas, punctuation, english letters, digits
      if (/[\s\r\n\t,،.؛;:!؟?«»"'/\\|()[\]{}<>_\-—–+*&%$#@^~`=0-9a-zA-Z\u06F0-\u06F9]/.test(char)) {
        lastDelimIndex = i;
        break;
      }
    }

    if (lastDelimIndex >= 0 && lastDelimIndex < chunkText.length - 1) {
      carryOverText = chunkText.slice(lastDelimIndex + 1);
      textToProcess = chunkText.slice(0, lastDelimIndex + 1);
    } else if (lastDelimIndex === -1) {
      // No delimiter found in entire chunk (very rare long word)
      carryOverText = chunkText;
      textToProcess = '';
    }
  }

  // Pre-normalize text according to settings
  const normalizedText = normalizePersianText(textToProcess, config);

  // Split into raw tokens using delimiters
  const rawTokens = normalizedText.split(WORD_DELIMITERS_REGEX);

  const validWords: string[] = [];
  let totalScanned = 0;
  let acceptedCount = 0;
  let shortCount = 0;
  let invalidCharsCount = 0;

  for (let i = 0; i < rawTokens.length; i++) {
    const raw = rawTokens[i];
    if (!raw) continue;

    const cleaned = cleanWord(raw);
    if (!cleaned) continue;

    totalScanned++;

    // Check validity of characters
    if (!isValidPersianWord(cleaned)) {
      invalidCharsCount++;
      continue;
    }

    // Count Persian letters (excluding ZWNJ)
    const letterCount = countPersianLetters(cleaned);

    // Enforce minimum length rule (e.g. >= 4 letters)
    if (letterCount < config.minimumWordLength) {
      shortCount++;
      continue;
    }

    // Optional maximum length rule
    if (config.maximumWordLength && config.maximumWordLength > 0 && letterCount > config.maximumWordLength) {
      shortCount++;
      continue;
    }

    acceptedCount++;
    validWords.push(cleaned);
  }

  return {
    validWords,
    totalScanned,
    acceptedCount,
    shortCount,
    invalidCharsCount,
    carryOverText,
  };
}

/**
 * Persian Alphabetical Comparator for accurate Iranian dictionary sorting
 */
const PERSIAN_ALPHABET_ORDER = 'آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیءئ';
const alphabetMap = new Map<string, number>();
for (let i = 0; i < PERSIAN_ALPHABET_ORDER.length; i++) {
  alphabetMap.set(PERSIAN_ALPHABET_ORDER[i], i + 1);
}

export function comparePersianWords(a: string, b: string): number {
  const lenA = a.length;
  const lenB = b.length;
  const minLen = Math.min(lenA, lenB);

  for (let i = 0; i < minLen; i++) {
    const charA = a[i];
    const charB = b[i];

    if (charA === charB) continue;

    const rankA = alphabetMap.get(charA) ?? 999;
    const rankB = alphabetMap.get(charB) ?? 999;

    if (rankA !== rankB) {
      return rankA - rankB;
    }
    return charA.localeCompare(charB, 'fa');
  }

  return lenA - lenB;
}

export const DEFAULT_EXTRACTION_CONFIG: ExtractionConfig = {
  minimumWordLength: 3,
  maximumWordLength: 0,
  normalizeArabicLetters: true,
  removeDiacritics: true,
  manageZWNJ: 'preserve_internal',
  removeNumbers: true,
  removePunctuation: true,
  chunkSizeBytes: 1024 * 1024 * 2, // 2MB chunk default
};
