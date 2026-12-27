/**
 * Wordchin Persian Text Extraction Web Worker Code
 * Optimized for huge files (hundreds of MB and 500k+ unique words)
 */

export const WORKER_SCRIPT_TEXT = `
self.onmessage = async function(e) {
  const { command, payload } = e.data;

  if (command === 'START') {
    try {
      await startExtraction(payload);
    } catch (err) {
      self.postMessage({
        type: 'ERROR',
        message: err && err.message ? err.message : 'خطای ناشناخته در پردازش فایل'
      });
    }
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
const DELIM_CHAR_REGEX = /[\\s\\r\\n\\t,،.؛;:!؟?«»"'/\\\\|()[\\]{}<>_\\-—–+*&%$#@^~\`=0-9a-zA-Z\\u06F0-\\u06F9]/;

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
  let count = 0;
  for (let i = 0; i < word.length; i++) {
    const code = word.charCodeAt(i);
    // Exclude ZWNJ (\u200C) and whitespace
    if (code !== 0x200C) count++;
  }
  return count;
}

async function startExtraction(payload) {
  const { file, rawText, fileName, config } = payload;
  isPaused = false;
  isCancelled = false;
  resumeResolver = null;

  const chunkSize = config.chunkSizeBytes || (1024 * 1024 * 2); // 2MB chunk default
  const minLen = config.minimumWordLength || 4;
  const maxLen = config.maximumWordLength || 0;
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

  const utf8Decoder = new TextDecoder('utf-8', { fatal: false });

  function processTokens(textToProcess) {
    if (!textToProcess) return;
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
      if (letterCount < minLen) {
        shortCount++;
        continue;
      }
      if (maxLen > 0 && letterCount > maxLen) {
        shortCount++;
        continue;
      }

      acceptedCount++;
      const cur = wordFrequencies.get(cleaned);
      wordFrequencies.set(cleaned, cur ? cur + 1 : 1);
    }
  }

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
          if (DELIM_CHAR_REGEX.test(fullChunkText[i])) {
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

      processTokens(textToProcess);

      processedBytes = nextOffset;
      offset = nextOffset;

      const now = performance.now();
      if (now - lastProgressReportTime > 120 || isLastChunk) {
        lastProgressReportTime = now;
        const elapsedSec = (now - startTime) / 1000;
        const speedMBs = elapsedSec > 0 ? (processedBytes / (1024 * 1024)) / elapsedSec : 0;
        const progressPercent = totalBytes > 0 ? Math.min(100, Math.round((processedBytes / totalBytes) * 100)) : 100;

        // O(1) progress update (no expensive full-map sort on every tick!)
        self.postMessage({
          type: 'PROGRESS',
          progressPercent,
          processedBytes,
          totalBytes,
          speedMBs: Math.round(speedMBs * 10) / 10,
          elapsedSeconds: Math.round(elapsedSec),
          extractedWords: acceptedCount,
          uniqueWords: wordFrequencies.size
        });
      }
    }
  } else if (rawText) {
    processTokens(rawText);
    processedBytes = totalBytes;
  }

  if (isCancelled) {
    wordFrequencies.clear();
    self.postMessage({ type: 'CANCELLED' });
    return;
  }

  const now = performance.now();
  const elapsedSec = (now - startTime) / 1000;
  const speedMBs = elapsedSec > 0 ? (processedBytes / (1024 * 1024)) / elapsedSec : 0;

  // Send words in large compact batches
  const BATCH_SIZE = 20000;
  let batch = [];
  let sentCount = 0;
  const totalUnique = wordFrequencies.size;

  for (const entry of wordFrequencies.entries()) {
    if (isCancelled) {
      wordFrequencies.clear();
      self.postMessage({ type: 'CANCELLED' });
      return;
    }
    batch.push(entry);
    if (batch.length >= BATCH_SIZE) {
      sentCount += batch.length;
      self.postMessage({
        type: 'WORD_BATCH',
        batch,
        isFinalBatch: sentCount >= totalUnique
      });
      batch = [];
    }
  }

  if (batch.length > 0) {
    self.postMessage({
      type: 'WORD_BATCH',
      batch,
      isFinalBatch: true
    });
  }

  wordFrequencies.clear();

  self.postMessage({
    type: 'COMPLETE',
    stats: {
      fileName: fileName || 'متن مستقیم',
      totalBytesProcessed: processedBytes,
      totalWordsScanned: totalScanned,
      totalAcceptedWords: acceptedCount,
      uniqueWordsCount: totalUnique,
      duplicateWordsRemoved: Math.max(0, acceptedCount - totalUnique),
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
 * Works seamlessly in both local Vite dev server, Electron, and standalone single-file builds!
 */
export function createExtractionWorker(): Worker {
  const blob = new Blob([WORKER_SCRIPT_TEXT], { type: 'application/javascript' });
  const workerUrl = URL.createObjectURL(blob);
  const worker = new Worker(workerUrl);
  const origTerminate = worker.terminate.bind(worker);
  worker.terminate = () => {
    origTerminate();
    URL.revokeObjectURL(workerUrl);
  };
  return worker;
}
