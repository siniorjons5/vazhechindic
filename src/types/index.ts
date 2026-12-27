export type ValidationStatus = 'pending' | 'approved' | 'rejected';

export interface WordEntry {
  word: string;
  normalized: string;
  length: number; // Persian letters count (excluding ZWNJ/symbols)
  frequency: number;
  validationStatus: ValidationStatus;
  firstSeenFile?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ImportFileRecord {
  id: string;
  fileName: string;
  fileSize: number; // bytes
  extractedWords: number;
  uniqueWords: number;
  date: string;
  status: 'ready' | 'processing' | 'completed' | 'cancelled' | 'error';
  errorMessage?: string;
  durationSeconds?: number;
}

export interface ExtractionConfig {
  minimumWordLength: number; // default: 4
  maximumWordLength?: number; // optional, 0 or undefined for no limit
  normalizeArabicLetters: boolean; // ي -> ی, ك -> ک, ۀ -> ه
  removeDiacritics: boolean; // اعراب
  manageZWNJ: 'preserve_internal' | 'remove_all' | 'space'; // نیم‌فاصله
  removeNumbers: boolean; // فارسی، عربی، انگلیسی
  removePunctuation: boolean;
  chunkSizeBytes: number; // e.g. 1MB = 1024 * 1024
  autoApproveOnImport?: boolean; // auto-mark imported words as approved
}

export interface ExtractionStats {
  totalFilesCount: number;
  totalBytesProcessed: number;
  totalWordsScanned: number; // Total tokens found
  totalAcceptedWords: number; // Total tokens >= 4 letters
  uniqueWordsCount: number; // Unique dictionary size
  duplicateWordsRemoved: number; // totalAcceptedWords - uniqueWordsCount
  rejectedShortCount: number; // < 4 letters
  rejectedInvalidCharsCount: number; // non-Persian characters
  highFrequencyCount: number; // frequency >= 10
  approvedWordsCount: number;
  pendingReviewCount: number;
  rejectedWordsCount: number;
}

export interface LiveProcessingState {
  isProcessing: boolean;
  isPaused: boolean;
  phase?: 'idle' | 'extracting' | 'saving' | 'completed' | 'error';
  statusMessage?: string;
  errorMessage?: string;
  currentFileName: string;
  currentFileIndex: number;
  totalFiles: number;
  processedBytes: number;
  totalBytes: number;
  processingSpeedMBs: number;
  elapsedSeconds: number;
  extractedWordsInRun: number;
  uniqueWordsInRun: number;
  savedWordsInRun?: number;
  totalWordsToSave?: number;
  progressPercent: number;
}

export interface WordFilter {
  searchTerm: string;
  minLetters?: number;
  maxLetters?: number;
  minFrequency?: number;
  status?: ValidationStatus | 'all';
  sortBy: 'frequency' | 'word' | 'length' | 'createdAt';
  sortOrder: 'asc' | 'desc';
}

export interface WordchinExportFormat {
  metadata: {
    source: string;
    version: number;
    language: string;
    minimumWordLength: number;
    generatedAt: string;
    totalUniqueWords: number;
  };
  words: Array<{
    word: string;
    normalized: string;
    length: number;
    frequency: number;
    validationStatus?: ValidationStatus;
  }>;
}
