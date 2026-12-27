import {
  WordEntry,
  ImportFileRecord,
  WordFilter,
  ValidationStatus,
  ExtractionStats,
} from '../types';
import { countPersianLetters, cleanWord, comparePersianWords } from '../utils/persianNormalizer';

const DB_NAME = 'WordchinPersianDB';
const DB_VERSION = 1;
const WORDS_STORE = 'words';
const HISTORY_STORE = 'importHistory';
const STATS_STORE = 'systemStats';

class DatabaseService {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<IDBDatabase> | null = null;

  public async getDB(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Words store
        if (!db.objectStoreNames.contains(WORDS_STORE)) {
          const wordsStore = db.createObjectStore(WORDS_STORE, { keyPath: 'word' });
          wordsStore.createIndex('frequency', 'frequency', { unique: false });
          wordsStore.createIndex('length', 'length', { unique: false });
          wordsStore.createIndex('validationStatus', 'validationStatus', { unique: false });
          wordsStore.createIndex('createdAt', 'createdAt', { unique: false });
        }

        // Import History store
        if (!db.objectStoreNames.contains(HISTORY_STORE)) {
          db.createObjectStore(HISTORY_STORE, { keyPath: 'id' });
        }

        // System Stats store
        if (!db.objectStoreNames.contains(STATS_STORE)) {
          db.createObjectStore(STATS_STORE, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });

    return this.initPromise;
  }

  /**
   * Batch upsert words extracted from files.
   * If word already exists, increments its frequency.
   */
  public async upsertBatch(
    wordCounts: Map<string, number>,
    fileName?: string
  ): Promise<{ inserted: number; updated: number }> {
    const db = await this.getDB();
    const now = Date.now();

    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readwrite');
      const store = tx.objectStore(WORDS_STORE);

      let inserted = 0;
      let updated = 0;

      tx.oncomplete = () => resolve({ inserted, updated });
      tx.onerror = () => reject(tx.error);

      // Iterate through words
      wordCounts.forEach((addedFreq, word) => {
        const getReq = store.get(word);
        getReq.onsuccess = () => {
          const existing = getReq.result as WordEntry | undefined;
          if (existing) {
            existing.frequency += addedFreq;
            existing.updatedAt = now;
            store.put(existing);
            updated++;
          } else {
            const newEntry: WordEntry = {
              word,
              normalized: word,
              length: countPersianLetters(word),
              frequency: addedFreq,
              validationStatus: 'pending',
              firstSeenFile: fileName || 'متن مستقیم',
              createdAt: now,
              updatedAt: now,
            };
            store.add(newEntry);
            inserted++;
          }
        };
      });
    });
  }

  /**
   * Add a single word manually
   */
  public async addManualWord(
    rawWord: string,
    validationStatus: ValidationStatus = 'approved',
    frequency: number = 1
  ): Promise<WordEntry> {
    const word = cleanWord(rawWord);
    if (!word) throw new Error('واژه نمی‌تواند خالی باشد');

    const db = await this.getDB();
    const now = Date.now();
    const length = countPersianLetters(word);

    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readwrite');
      const store = tx.objectStore(WORDS_STORE);
      const getReq = store.get(word);

      getReq.onsuccess = () => {
        const existing = getReq.result as WordEntry | undefined;
        if (existing) {
          existing.frequency += frequency;
          existing.validationStatus = validationStatus;
          existing.updatedAt = now;
          store.put(existing);
          tx.oncomplete = () => resolve(existing);
        } else {
          const newEntry: WordEntry = {
            word,
            normalized: word,
            length,
            frequency,
            validationStatus,
            firstSeenFile: 'افزودن دستی',
            createdAt: now,
            updatedAt: now,
          };
          store.add(newEntry);
          tx.oncomplete = () => resolve(newEntry);
        }
      };

      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * Delete a single word
   */
  public async deleteWord(word: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readwrite');
      const store = tx.objectStore(WORDS_STORE);
      store.delete(word);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * Bulk delete words
   */
  public async bulkDelete(words: string[]): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readwrite');
      const store = tx.objectStore(WORDS_STORE);
      words.forEach((w) => store.delete(w));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * Update validation status of a single word
   */
  public async updateStatus(word: string, status: ValidationStatus): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readwrite');
      const store = tx.objectStore(WORDS_STORE);
      const req = store.get(word);
      req.onsuccess = () => {
        const entry = req.result as WordEntry | undefined;
        if (entry) {
          entry.validationStatus = status;
          entry.updatedAt = Date.now();
          store.put(entry);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * Bulk update validation status
   */
  public async bulkUpdateStatus(words: string[], status: ValidationStatus): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readwrite');
      const store = tx.objectStore(WORDS_STORE);
      const now = Date.now();

      words.forEach((word) => {
        const req = store.get(word);
        req.onsuccess = () => {
          const entry = req.result as WordEntry | undefined;
          if (entry) {
            entry.validationStatus = status;
            entry.updatedAt = now;
            store.put(entry);
          }
        };
      });

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * Fetch words with filtering, sorting, and pagination
   */
  public async getWords(
    filter: WordFilter,
    page: number = 1,
    pageSize: number = 50
  ): Promise<{ words: WordEntry[]; totalCount: number }> {
    const db = await this.getDB();

    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readonly');
      const store = tx.objectStore(WORDS_STORE);

      const allMatches: WordEntry[] = [];
      const cursorReq = store.openCursor();

      cursorReq.onsuccess = (e) => {
        const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
        if (cursor) {
          const entry = cursor.value as WordEntry;

          // Apply filters
          let matches = true;

          if (filter.searchTerm) {
            const term = filter.searchTerm.trim();
            if (!entry.word.includes(term)) {
              matches = false;
            }
          }

          if (matches && filter.minLetters && entry.length < filter.minLetters) {
            matches = false;
          }

          if (matches && filter.maxLetters && entry.length > filter.maxLetters) {
            matches = false;
          }

          if (matches && filter.minFrequency && entry.frequency < filter.minFrequency) {
            matches = false;
          }

          if (matches && filter.status && filter.status !== 'all' && entry.validationStatus !== filter.status) {
            matches = false;
          }

          if (matches) {
            allMatches.push(entry);
          }

          cursor.continue();
        } else {
          // Cursor finished, sort results
          allMatches.sort((a, b) => {
            let res = 0;
            if (filter.sortBy === 'frequency') {
              res = a.frequency - b.frequency;
            } else if (filter.sortBy === 'length') {
              res = a.length - b.length;
            } else if (filter.sortBy === 'createdAt') {
              res = a.createdAt - b.createdAt;
            } else {
              res = comparePersianWords(a.word, b.word);
            }
            return filter.sortOrder === 'desc' ? -res : res;
          });

          const totalCount = allMatches.length;
          const start = (page - 1) * pageSize;
          const paginated = allMatches.slice(start, start + pageSize);

          resolve({ words: paginated, totalCount });
        }
      };

      cursorReq.onerror = () => reject(cursorReq.error);
    });
  }

  /**
   * Get top N words by frequency for analytics charts
   */
  public async getTopWords(limit: number = 10): Promise<WordEntry[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readonly');
      const store = tx.objectStore(WORDS_STORE);
      const index = store.index('frequency');

      const words: WordEntry[] = [];
      // open cursor descending by frequency
      const cursorReq = index.openCursor(null, 'prev');

      cursorReq.onsuccess = (e) => {
        const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
        if (cursor && words.length < limit) {
          words.push(cursor.value as WordEntry);
          cursor.continue();
        } else {
          resolve(words);
        }
      };

      cursorReq.onerror = () => reject(cursorReq.error);
    });
  }

  /**
   * Get all words for export (TXT, JSON, CSV)
   */
  public async getAllWords(): Promise<WordEntry[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readonly');
      const store = tx.objectStore(WORDS_STORE);
      const req = store.getAll();

      req.onsuccess = () => {
        const words = (req.result as WordEntry[]) || [];
        // Default sort by frequency descending
        words.sort((a, b) => b.frequency - a.frequency);
        resolve(words);
      };

      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Calculate database stats
   */
  public async getStats(): Promise<ExtractionStats> {
    const db = await this.getDB();
    const history = await this.getImportHistory();

    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readonly');
      const store = tx.objectStore(WORDS_STORE);

      let totalWordsScanned = 0;
      let uniqueWordsCount = 0;
      let highFrequencyCount = 0;
      let approvedWordsCount = 0;
      let pendingReviewCount = 0;
      let rejectedWordsCount = 0;

      const cursorReq = store.openCursor();

      cursorReq.onsuccess = (e) => {
        const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
        if (cursor) {
          const entry = cursor.value as WordEntry;
          uniqueWordsCount++;
          totalWordsScanned += entry.frequency;

          if (entry.frequency >= 10) highFrequencyCount++;
          if (entry.validationStatus === 'approved') approvedWordsCount++;
          else if (entry.validationStatus === 'rejected') rejectedWordsCount++;
          else pendingReviewCount++;

          cursor.continue();
        } else {
          const totalBytesProcessed = history.reduce((acc, h) => acc + (h.fileSize || 0), 0);
          const duplicateWordsRemoved = Math.max(0, totalWordsScanned - uniqueWordsCount);

          resolve({
            totalFilesCount: history.length,
            totalBytesProcessed,
            totalWordsScanned,
            totalAcceptedWords: totalWordsScanned,
            uniqueWordsCount,
            duplicateWordsRemoved,
            rejectedShortCount: 0,
            rejectedInvalidCharsCount: 0,
            highFrequencyCount,
            approvedWordsCount,
            pendingReviewCount,
            rejectedWordsCount,
          });
        }
      };

      cursorReq.onerror = () => reject(cursorReq.error);
    });
  }

  /**
   * Save import file record
   */
  public async saveImportRecord(record: ImportFileRecord): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([HISTORY_STORE], 'readwrite');
      const store = tx.objectStore(HISTORY_STORE);
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * Fetch all import history
   */
  public async getImportHistory(): Promise<ImportFileRecord[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([HISTORY_STORE], 'readonly');
      const store = tx.objectStore(HISTORY_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as ImportFileRecord[]) || [];
        // Sort newest first
        list.sort((a, b) => b.id.localeCompare(a.id));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Delete single import history item
   */
  public async deleteImportRecord(id: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([HISTORY_STORE], 'readwrite');
      const store = tx.objectStore(HISTORY_STORE);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * Clear database
   */
  public async clearAll(): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE, HISTORY_STORE, STATS_STORE], 'readwrite');
      tx.objectStore(WORDS_STORE).clear();
      tx.objectStore(HISTORY_STORE).clear();
      tx.objectStore(STATS_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

export const dbService = new DatabaseService();
