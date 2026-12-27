/**
 * Wordchin Persian Text Extraction Web Worker Code
 * Designed to execute in a Web Worker thread for high-performance chunked file processing
 */

export const WORKER_SCRIPT_TEXT = `
self.onmessage = async function(e) {
  const { command, payload } = e.data;

  if (command === 'START') {
    startExtraction(payload);
  } else if (command === 'PAUSE') {
    isPaused = true;
  } else if (command === 'RESUME') {
    isPaused = false;
    if (resumeResolver) {
      resumeResolver();
      resumeResolver = null;
    }
  } else if (command === 'CANCEL') {
    isCancelled = true;
    if (resumeResolver) {
      resumeResolver();
      resumeResolver = null;
    }
  }
};

let isPaused = false;
let isCancelled = false;
let resumeResolver = null;

const PERSIAN_LETTERS_REGEX = /^[آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیئء\\u200C]+$/;
const PERSIAN_ONLY_CHARS_REGEX = /[آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیئء]/g;
const DIACRITICS_REGEX = /[\\u064B-\\u065F\\u0670\\u0640]/g;
const DIGITS_REGEX = /[0-9\\u06F0-\\u06F9\\u0660-\\u0669]/g;
const WORD_DELIMITERS_REGEX = /[\\s\\r\\n\\t\\f\\v,،.؛;:!؟?«»"'/\\\\|()[\\]{}<>_\\-—–+*&%$#@^~\`=]+/g;

function normalizeText(text, config) {
  if (!text) return '';
  let res = text;
  if (config.removeDiacritics !== false) {
    res = res.replace(DIACRITICS_REGEX, '');
  }
  if (config.normalizeArabicLetters !== false) {
    res = res
      .replace(/[\\u064A\\u0649]/g, 'ی')
      .replace(/[\\u0643\\u06AA]/g, 'ک')
      .replace(/[\\u06C0\\u0629]/g, 'ه')
      .replace(/[\\u0623\\u0625\\u0671]/g, 'ا');
  }
  if (config.removeNumbers) {
    res = res.replace(DIGITS_REGEX, ' ');
  }
  const zwnjMode = config.manageZWNJ || 'preserve_internal';
  if (zwnjMode === 'remove_all') {
    res = res.replace(/\\u200C/g, '');
  } else if (zwnjMode === 'space') {
    res = res.replace(/\\u200C/g, ' ');
  } else {
    res = res.replace(/\\u200C{2,}/g, '\\u200C');
  }
  return res;
}

function cleanWord(raw) {
  if (!raw) return '';
  return raw.replace(/^[\\s\\u200C]+/, '').replace(/[\\s\\u200C]+$/, '');
}

function countPersianLetters(word) {
  if (!word) return 0;
  const matches = word.match(PERSIAN_ONLY_CHARS_REGEX);
  return matches ? matches.length : 0;
}

async function startExtraction(payload) {
  const { file, rawText, fileName, config } = payload;
  isPaused = false;
  isCancelled = false;
  resumeResolver = null;

  const chunkSize = config.chunkSizeBytes || (1024 * 1024 * 2); // 2MB chunk default
  const totalBytes = file ? file.size : (new TextEncoder().encode(rawText || '')).length;

  const wordFrequencies = new Map();
  let totalScanned = 0;
  let acceptedCount = 0;
  let shortCount = 0;
  let invalidCharsCount = 0;

  const startTime = performance.now();
  let lastProgressReportTime = startTime;
  let processedBytes = 0;
  let carryOverText = '';

  const utf8Decoder = new TextDecoder('utf-8', { fatal: false, stream: true });

  if (file) {
    let offset = 0;

    while (offset < totalBytes && !isCancelled) {
      if (isPaused) {
        self.postMessage({ type: 'STATUS', status: 'paused' });
        await new Promise(resolve => { resumeResolver = resolve; });
        if (isCancelled) break;
        self.postMessage({ type: 'STATUS', status: 'resumed' });
      }

      const nextOffset = Math.min(offset + chunkSize, totalBytes);
      const isLastChunk = nextOffset >= totalBytes;

      const sliceBlob = file.slice(offset, nextOffset);
      const arrayBuffer = await sliceBlob.arrayBuffer();
      const decodedChunk = utf8Decoder.decode(arrayBuffer, { stream: !isLastChunk });

      const fullChunkText = carryOverText + decodedChunk;
      carryOverText = '';

      let textToProcess = fullChunkText;

      if (!isLastChunk && fullChunkText.length > 0) {
        let lastDelimIndex = -1;
        for (let i = fullChunkText.length - 1; i >= 0; i--) {
          const char = fullChunkText[i];
          if (/[\\s\\r\\n\\t,،.؛;:!؟?«»"'/\\\\|()[\\]{}<>_\\-—–+*&%$#@^~\`=0-9a-zA-Z\\u06F0-\\u06F9]/.test(char)) {
            lastDelimIndex = i;
            break;
          }
        }
        if (lastDelimIndex >= 0 && lastDelimIndex < fullChunkText.length - 1) {
          carryOverText = fullChunkText.slice(lastDelimIndex + 1);
          textToProcess = fullChunkText.slice(0, lastDelimIndex + 1);
        } else if (lastDelimIndex === -1) {
          carryOverText = fullChunkText;
          textToProcess = '';
        }
      }

      if (textToProcess) {
        const normalized = normalizeText(textToProcess, config);
        const tokens = normalized.split(WORD_DELIMITERS_REGEX);

        for (let i = 0; i < tokens.length; i++) {
          const raw = tokens[i];
          if (!raw) continue;
          const cleaned = cleanWord(raw);
          if (!cleaned) continue;

          totalScanned++;

          if (!PERSIAN_LETTERS_REGEX.test(cleaned)) {
            invalidCharsCount++;
            continue;
          }

          const letterCount = countPersianLetters(cleaned);
          if (letterCount < config.minimumWordLength) {
            shortCount++;
            continue;
          }
          if (config.maximumWordLength && config.maximumWordLength > 0 && letterCount > config.maximumWordLength) {
            shortCount++;
            continue;
          }

          acceptedCount++;
          const cur = wordFrequencies.get(cleaned) || 0;
          wordFrequencies.set(cleaned, cur + 1);
        }
      }

      processedBytes = nextOffset;
      offset = nextOffset;

      const now = performance.now();
      if (now - lastProgressReportTime > 120 || isLastChunk) {
        lastProgressReportTime = now;
        const elapsedSec = (now - startTime) / 1000;
        const speedMBs = elapsedSec > 0 ? (processedBytes / (1024 * 1024)) / elapsedSec : 0;
        const progressPercent = totalBytes > 0 ? Math.min(100, Math.round((processedBytes / totalBytes) * 100)) : 100;

        // Get top 6 words preview
        const topWordsPreview = Array.from(wordFrequencies.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([word, freq]) => ({ word, freq }));

        self.postMessage({
          type: 'PROGRESS',
          progressPercent,
          processedBytes,
          totalBytes,
          speedMBs: Math.round(speedMBs * 10) / 10,
          elapsedSeconds: Math.round(elapsedSec),
          extractedWords: acceptedCount,
          uniqueWords: wordFrequencies.size,
          topWordsPreview
        });
      }
    }
  } else if (rawText) {
    // Process direct text string
    const normalized = normalizeText(rawText, config);
    const tokens = normalized.split(WORD_DELIMITERS_REGEX);

    for (let i = 0; i < tokens.length; i++) {
      if (isCancelled) break;
      const raw = tokens[i];
      if (!raw) continue;
      const cleaned = cleanWord(raw);
      if (!cleaned) continue;

      totalScanned++;

      if (!PERSIAN_LETTERS_REGEX.test(cleaned)) {
        invalidCharsCount++;
        continue;
      }

      const letterCount = countPersianLetters(cleaned);
      if (letterCount < config.minimumWordLength) {
        shortCount++;
        continue;
      }
      if (config.maximumWordLength && config.maximumWordLength > 0 && letterCount > config.maximumWordLength) {
        shortCount++;
        continue;
      }

      acceptedCount++;
      const cur = wordFrequencies.get(cleaned) || 0;
      wordFrequencies.set(cleaned, cur + 1);
    }

    processedBytes = totalBytes;
  }

  if (isCancelled) {
    self.postMessage({ type: 'CANCELLED' });
    return;
  }

  const now = performance.now();
  const elapsedSec = (now - startTime) / 1000;
  const speedMBs = elapsedSec > 0 ? (processedBytes / (1024 * 1024)) / elapsedSec : 0;

  // Convert map to plain array in chunks of 5,000 to safely send across worker postMessage
  const wordsEntries = Array.from(wordFrequencies.entries());
  const BATCH_SIZE = 5000;

  for (let i = 0; i < wordsEntries.length; i += BATCH_SIZE) {
    const chunk = wordsEntries.slice(i, i + BATCH_SIZE);
    self.postMessage({
      type: 'WORD_BATCH',
      batch: chunk,
      isFinalBatch: i + BATCH_SIZE >= wordsEntries.length
    });
  }

  self.postMessage({
    type: 'COMPLETE',
    stats: {
      fileName: fileName || 'متن مستقیم',
      totalBytesProcessed: processedBytes,
      totalWordsScanned: totalScanned,
      totalAcceptedWords: acceptedCount,
      uniqueWordsCount: wordFrequencies.size,
      duplicateWordsRemoved: Math.max(0, acceptedCount - wordFrequencies.size),
      rejectedShortCount: shortCount,
      rejectedInvalidCharsCount: invalidCharsCount,
      durationSeconds: Math.round(elapsedSec * 10) / 10,
      speedMBs: Math.round(speedMBs * 10) / 10
    }
  });
};
`;

/**
 * Creates a Web Worker instance safely using a Blob URL.
 * Works seamlessly in both local Vite dev server and standalone single-file builds!
 */
export function createExtractionWorker(): Worker {
  const blob = new Blob([WORKER_SCRIPT_TEXT], { type: 'application/javascript' });
  const workerUrl = URL.createObjectURL(blob);
  const worker = new Worker(workerUrl);
  return worker;
}
