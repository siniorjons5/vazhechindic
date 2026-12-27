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
const CHUNK_SIZE = 2500;

export interface UpsertBatchOptions {
  onProgress?: (saved: number, total: number, inserted: number, updated: number) => void;
  shouldCancel?: () => boolean;
  defaultStatus?: ValidationStatus;
}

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

        if (!db.objectStoreNames.contains(WORDS_STORE)) {
          const wordsStore = db.createObjectStore(WORDS_STORE, { keyPath: 'word' });
          wordsStore.createIndex('frequency', 'frequency', { unique: false });
          wordsStore.createIndex('length', 'length', { unique: false });
          wordsStore.createIndex('validationStatus', 'validationStatus', { unique: false });
          wordsStore.createIndex('createdAt', 'createdAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(HISTORY_STORE)) {
          db.createObjectStore(HISTORY_STORE, { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains(STATS_STORE)) {
          db.createObjectStore(STATS_STORE, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => {
          this.db = null;
          this.initPromise = null;
        };
        this.db = db;
        resolve(db);
      };

      request.onerror = () => {
        this.initPromise = null;
        reject(request.error || new Error('خطا در باز کردن پایگاه داده IndexedDB'));
      };

      request.onblocked = () => {
        this.initPromise = null;
        reject(new Error('پایگاه داده IndexedDB توسط تب یا پنجره دیگری قفل شده است'));
      };
    });

    return this.initPromise;
  }

  private async getStoreCount(storeName: string): Promise<number> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([storeName], 'readonly');
      const req = tx.objectStore(storeName).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  private async getIndexCount(indexName: string, query?: IDBValidKey | IDBKeyRange): Promise<number> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readonly');
      const index = tx.objectStore(WORDS_STORE).index(indexName);
      const req = query !== undefined ? index.count(query) : index.count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  private async getStatValue(key: string): Promise<number | null> {
    const db = await this.getDB();
    return new Promise((resolve) => {
      const tx = db.transaction([STATS_STORE], 'readonly');
      const req = tx.objectStore(STATS_STORE).get(key);
      req.onsuccess = () => resolve(req.result ? Number(req.result.value) : null);
      req.onerror = () => resolve(null);
      tx.onabort = () => resolve(null);
    });
  }

  private async setStatValue(key: string, value: number): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STATS_STORE], 'readwrite');
      tx.objectStore(STATS_STORE).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  private async incrementTotalScanned(delta: number): Promise<void> {
    if (!delta) return;
    const current = await this.getStatValue('totalWordsScanned');
    if (current !== null) {
      await this.setStatValue('totalWordsScanned', Math.max(0, current + delta));
    }
  }

  /**
   * High-performance chunked batch upsert for huge dictionaries (500k+ words).
   * Writes in small 2,500-word transactions so Chromium/Electron never hangs or aborts.
   * When the DB is initially empty, skips all get() calls for 2x-5x faster ingestion.
   */
  public async upsertBatch(
    wordCounts: Map<string, number>,
    fileName?: string,
    options?: UpsertBatchOptions
  ): Promise<{ inserted: number; updated: number; cancelled: boolean }> {
    const db = await this.getDB();
    const total = wordCounts.size;
    if (total === 0) {
      return { inserted: 0, updated: 0, cancelled: false };
    }

    const now = Date.now();
    const sourceLabel = fileName || 'متن مستقیم';
    const initialStatus: ValidationStatus = options?.defaultStatus || 'pending';
    const entries = Array.from(wordCounts.entries());
    const initialCount = await this.getStoreCount(WORDS_STORE);
    const fastInsertMode = initialCount === 0;

    let inserted = 0;
    let updated = 0;
    let saved = 0;
    let addedFrequencyTotal = 0;

    for (let start = 0; start < total; start += CHUNK_SIZE) {
      if (options?.shouldCancel?.()) {
        if (addedFrequencyTotal > 0) {
          await this.incrementTotalScanned(addedFrequencyTotal);
        }
        return { inserted, updated, cancelled: true };
      }

      const end = Math.min(start + CHUNK_SIZE, total);
      const chunk = entries.slice(start, end);

      const chunkResult = await new Promise<{ inserted: number; updated: number; freqSum: number }>(
        (resolve, reject) => {
          const tx = db.transaction([WORDS_STORE], 'readwrite');
          const store = tx.objectStore(WORDS_STORE);

          let chunkInserted = 0;
          let chunkUpdated = 0;
          let freqSum = 0;

          tx.oncomplete = () =>
            resolve({ inserted: chunkInserted, updated: chunkUpdated, freqSum });
          tx.onerror = () =>
            reject(tx.error || new Error('خطا در ذخیره‌سازی گروهی واژگان در پایگاه داده'));
          tx.onabort = () =>
            reject(tx.error || new Error('تراکنش پایگاه داده لغو شد (کمبود حافظه یا وقفه)'));

          if (fastInsertMode) {
            for (let i = 0; i < chunk.length; i++) {
              const [word, addedFreq] = chunk[i];
              freqSum += addedFreq;
              store.put({
                word,
                normalized: word,
                length: countPersianLetters(word),
                frequency: addedFreq,
                validationStatus: initialStatus,
                firstSeenFile: sourceLabel,
                createdAt: now,
                updatedAt: now,
              } as WordEntry);
              chunkInserted++;
            }
          } else {
            for (let i = 0; i < chunk.length; i++) {
              const [word, addedFreq] = chunk[i];
              freqSum += addedFreq;
              const getReq = store.get(word);
              getReq.onsuccess = () => {
                const existing = getReq.result as WordEntry | undefined;
                if (existing) {
                  existing.frequency += addedFreq;
                  existing.updatedAt = now;
                  store.put(existing);
                  chunkUpdated++;
                } else {
                  store.put({
                    word,
                    normalized: word,
                    length: countPersianLetters(word),
                    frequency: addedFreq,
                    validationStatus: initialStatus,
                    firstSeenFile: sourceLabel,
                    createdAt: now,
                    updatedAt: now,
                  } as WordEntry);
                  chunkInserted++;
                }
              };
            }
          }
        }
      );

      inserted += chunkResult.inserted;
      updated += chunkResult.updated;
      addedFrequencyTotal += chunkResult.freqSum;
      saved = end;

      options?.onProgress?.(saved, total, inserted, updated);

      // Yield to browser/Electron event loop so UI updates smoothly
      await new Promise<void>((r) => setTimeout(r, 0));
    }

    // Update fast cached total count
    const prevTotal = await this.getStatValue('totalWordsScanned');
    if (prevTotal !== null) {
      await this.setStatValue('totalWordsScanned', prevTotal + addedFrequencyTotal);
    } else if (fastInsertMode) {
      await this.setStatValue('totalWordsScanned', addedFrequencyTotal);
    }

    return { inserted, updated, cancelled: false };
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

    const saved = await new Promise<WordEntry>((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readwrite');
      const store = tx.objectStore(WORDS_STORE);
      const getReq = store.get(word);
      let resultEntry: WordEntry;

      getReq.onsuccess = () => {
        const existing = getReq.result as WordEntry | undefined;
        if (existing) {
          existing.frequency += frequency;
          existing.validationStatus = validationStatus;
          existing.updatedAt = now;
          resultEntry = existing;
          store.put(existing);
        } else {
          resultEntry = {
            word,
            normalized: word,
            length,
            frequency,
            validationStatus,
            firstSeenFile: 'افزودن دستی',
            createdAt: now,
            updatedAt: now,
          };
          store.add(resultEntry);
        }
      };

      tx.oncomplete = () => resolve(resultEntry);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });

    await this.incrementTotalScanned(frequency);
    return saved;
  }

  /**
   * Delete a single word
   */
  public async deleteWord(word: string): Promise<void> {
    const db = await this.getDB();
    let deletedFreq = 0;

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readwrite');
      const store = tx.objectStore(WORDS_STORE);
      const req = store.get(word);
      req.onsuccess = () => {
        if (req.result) deletedFreq = (req.result as WordEntry).frequency || 0;
        store.delete(word);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });

    if (deletedFreq > 0) await this.incrementTotalScanned(-deletedFreq);
  }

  /**
   * Bulk delete words
   */
  public async bulkDelete(words: string[]): Promise<void> {
    const db = await this.getDB();
    let deletedFreq = 0;

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readwrite');
      const store = tx.objectStore(WORDS_STORE);
      words.forEach((w) => {
        const req = store.get(w);
        req.onsuccess = () => {
          if (req.result) deletedFreq += (req.result as WordEntry).frequency || 0;
          store.delete(w);
        };
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });

    if (deletedFreq > 0) await this.incrementTotalScanned(-deletedFreq);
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
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  /**
   * Bulk update validation status
   */
  public async bulkUpdateStatus(words: string[], status: ValidationStatus): Promise<void> {
    const db = await this.getDB();
    const now = Date.now();

    for (let start = 0; start < words.length; start += CHUNK_SIZE) {
      const chunk = words.slice(start, start + CHUNK_SIZE);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([WORDS_STORE], 'readwrite');
        const store = tx.objectStore(WORDS_STORE);

        chunk.forEach((word) => {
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
        tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
      });
    }
  }

  /**
   * Fast native index counts for validation statuses (O(1) per status)
   */
  public async getStatusCounts(): Promise<{ pending: number; approved: number; rejected: number }> {
    await this.getDB();
    const [pending, approved, rejected] = await Promise.all([
      this.getIndexCount('validationStatus', IDBKeyRange.only('pending')),
      this.getIndexCount('validationStatus', IDBKeyRange.only('approved')),
      this.getIndexCount('validationStatus', IDBKeyRange.only('rejected')),
    ]);
    return { pending, approved, rejected };
  }

  /**
   * Fast validation queue loader (stops at limit instead of loading 440k+ words!)
   */
  public async getValidationQueue(
    mode: 'pending' | 'single_freq' | 'long_words' | 'with_zwnj',
    limit: number = 100
  ): Promise<WordEntry[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readonly');
      const store = tx.objectStore(WORDS_STORE);

      let source: IDBObjectStore | IDBIndex = store;
      let range: IDBKeyRange | null = null;

      if (mode === 'pending') {
        source = store.index('validationStatus');
        range = IDBKeyRange.only('pending');
      } else if (mode === 'single_freq') {
        source = store.index('frequency');
        range = IDBKeyRange.only(1);
      } else if (mode === 'long_words') {
        source = store.index('length');
        range = IDBKeyRange.lowerBound(8);
      }

      const results: WordEntry[] = [];
      const req = source.openCursor(range);
      req.onsuccess = (e) => {
        const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
        if (!cursor || results.length >= limit) {
          resolve(results);
          return;
        }
        const entry = cursor.value as WordEntry;
        if (mode !== 'with_zwnj' || entry.word.includes('\u200C')) {
          results.push(entry);
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  /**
   * Approve (or change status of) ALL records matching fromStatus in chunked transactions.
   * Safe for 500,000+ words with live progress updates and zero UI freeze.
   */
  public async bulkUpdateAllStatus(
    targetStatus: ValidationStatus,
    fromStatus: ValidationStatus = 'pending',
    onProgress?: (updated: number, total: number) => void
  ): Promise<number> {
    const db = await this.getDB();
    const total = await this.getIndexCount('validationStatus', IDBKeyRange.only(fromStatus));
    if (total === 0) return 0;

    let updatedTotal = 0;
    const now = Date.now();

    while (true) {
      // Grab a chunk of matching primary keys via the validationStatus index
      const chunkKeys = await new Promise<string[]>((resolve, reject) => {
        const tx = db.transaction([WORDS_STORE], 'readonly');
        const index = tx.objectStore(WORDS_STORE).index('validationStatus');
        const req = index.getAllKeys(IDBKeyRange.only(fromStatus), CHUNK_SIZE);
        req.onsuccess = () => resolve((req.result as string[]) || []);
        req.onerror = () => reject(req.error);
        tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
      });

      if (chunkKeys.length === 0) break;

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([WORDS_STORE], 'readwrite');
        const store = tx.objectStore(WORDS_STORE);
        for (let i = 0; i < chunkKeys.length; i++) {
          const getReq = store.get(chunkKeys[i]);
          getReq.onsuccess = () => {
            const entry = getReq.result as WordEntry | undefined;
            if (entry) {
              entry.validationStatus = targetStatus;
              entry.updatedAt = now;
              store.put(entry);
            }
          };
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
      });

      updatedTotal += chunkKeys.length;
      onProgress?.(Math.min(updatedTotal, total), total);

      // Yield to event loop so React updates progress bar smoothly
      await new Promise<void>((r) => setTimeout(r, 0));
    }

    return updatedTotal;
  }

  /**
   * Instant word counts for each specified letter length using the 'length' index
   */
  public async getLengthCounts(lengths: number[]): Promise<Record<number, number>> {
    await this.getDB();
    const pairs = await Promise.all(
      lengths.map(async (len) => {
        const count = await this.getIndexCount('length', IDBKeyRange.only(len));
        return [len, count] as const;
      })
    );
    const result: Record<number, number> = {};
    pairs.forEach(([len, count]) => {
      result[len] = count;
    });
    return result;
  }

  /**
   * Fast paginated query for words of a specific length (3..8+ letters).
   * Avoids loading the entire 500k+ word database into memory.
   */
  public async getWordsByLengthPage(
    targetLength: number,
    minFreq: number = 1,
    searchTerm: string = '',
    page: number = 1,
    pageSize: number = 120
  ): Promise<{ words: WordEntry[]; totalCount: number }> {
    const db = await this.getDB();
    const skip = Math.max(0, (page - 1) * pageSize);
    const term = searchTerm.trim();

    // Fast path: no substring search and minFreq <= 1
    if (!term && minFreq <= 1) {
      const totalCount = await this.getIndexCount('length', IDBKeyRange.only(targetLength));
      const words = await new Promise<WordEntry[]>((resolve, reject) => {
        const tx = db.transaction([WORDS_STORE], 'readonly');
        const index = tx.objectStore(WORDS_STORE).index('length');
        const results: WordEntry[] = [];
        let advanced = false;
        const req = index.openCursor(IDBKeyRange.only(targetLength));

        req.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
          if (!cursor) {
            resolve(results);
            return;
          }
          if (!advanced && skip > 0) {
            advanced = true;
            cursor.advance(skip);
            return;
          }
          const entry = cursor.value as WordEntry;
          if (entry.validationStatus !== 'rejected') {
            results.push(entry);
            if (results.length >= pageSize) {
              resolve(results);
              return;
            }
          }
          cursor.continue();
        };
        req.onerror = () => reject(req.error);
        tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
      });
      return { words, totalCount };
    }

    // Filtered path using the 'length' index (still only scans that single length bucket!)
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readonly');
      const index = tx.objectStore(WORDS_STORE).index('length');
      const results: WordEntry[] = [];
      let totalCount = 0;
      const req = index.openCursor(IDBKeyRange.only(targetLength));

      req.onsuccess = (e) => {
        const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
        if (!cursor) {
          resolve({ words: results, totalCount });
          return;
        }
        const entry = cursor.value as WordEntry;
        const ok =
          entry.validationStatus !== 'rejected' &&
          entry.frequency >= minFreq &&
          (!term || entry.word.includes(term));

        if (ok) {
          if (totalCount >= skip && results.length < pageSize) {
            results.push(entry);
          }
          totalCount++;
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  /**
   * Read all non-rejected words of a single length for export (never scans other lengths)
   */
  public async getAllWordsByLength(targetLength: number, minFreq: number = 1): Promise<WordEntry[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readonly');
      const index = tx.objectStore(WORDS_STORE).index('length');
      const results: WordEntry[] = [];
      const req = index.openCursor(IDBKeyRange.only(targetLength));

      req.onsuccess = (e) => {
        const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
        if (!cursor) {
          results.sort((a, b) => b.frequency - a.frequency);
          resolve(results);
          return;
        }
        const entry = cursor.value as WordEntry;
        if (entry.validationStatus !== 'rejected' && entry.frequency >= minFreq) {
          results.push(entry);
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  /**
   * Fast paginated word lookup.
   * Uses native IndexedDB indexes + cursor.advance() when no substring search is active,
   * making page loading instant even with 500,000+ words.
   */
  public async getWords(
    filter: WordFilter,
    page: number = 1,
    pageSize: number = 50
  ): Promise<{ words: WordEntry[]; totalCount: number }> {
    const db = await this.getDB();
    const skip = Math.max(0, (page - 1) * pageSize);
    const hasSearch = Boolean(filter.searchTerm && filter.searchTerm.trim());
    const hasMinLetters = Boolean(filter.minLetters);
    const hasMaxLetters = Boolean(filter.maxLetters);
    const exactLength =
      hasMinLetters && hasMaxLetters && filter.minLetters === filter.maxLetters
        ? filter.minLetters
        : undefined;
    const hasMinFreq = Boolean(filter.minFrequency);
    const hasStatus = Boolean(filter.status && filter.status !== 'all');

    // Fast path 1: Pure indexed browse (no search term, no mixed constraints)
    if (!hasSearch && !hasMinLetters && !hasMaxLetters && !hasMinFreq && !hasStatus) {
      const totalCount = await this.getStoreCount(WORDS_STORE);
      const direction: IDBCursorDirection = filter.sortOrder === 'desc' ? 'prev' : 'next';

      const words = await new Promise<WordEntry[]>((resolve, reject) => {
        const tx = db.transaction([WORDS_STORE], 'readonly');
        const store = tx.objectStore(WORDS_STORE);
        const source: IDBObjectStore | IDBIndex =
          filter.sortBy === 'frequency'
            ? store.index('frequency')
            : filter.sortBy === 'length'
              ? store.index('length')
              : filter.sortBy === 'createdAt'
                ? store.index('createdAt')
                : store;

        const results: WordEntry[] = [];
        let advanced = false;
        const req = source.openCursor(null, direction);

        req.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
          if (!cursor) {
            resolve(results);
            return;
          }
          if (!advanced && skip > 0) {
            advanced = true;
            cursor.advance(skip);
            return;
          }
          results.push(cursor.value as WordEntry);
          if (results.length >= pageSize) {
            resolve(results);
            return;
          }
          cursor.continue();
        };
        req.onerror = () => reject(req.error);
        tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
      });

      return { words, totalCount };
    }

    // Fast path 2: Filter strictly by minimum frequency using frequency index
    if (!hasSearch && !hasMinLetters && !hasMaxLetters && !hasStatus && hasMinFreq && filter.sortBy === 'frequency') {
      const range = IDBKeyRange.lowerBound(filter.minFrequency!);
      const totalCount = await this.getIndexCount('frequency', range);
      const direction: IDBCursorDirection = filter.sortOrder === 'desc' ? 'prev' : 'next';

      const words = await new Promise<WordEntry[]>((resolve, reject) => {
        const tx = db.transaction([WORDS_STORE], 'readonly');
        const index = tx.objectStore(WORDS_STORE).index('frequency');
        const results: WordEntry[] = [];
        let advanced = false;
        const req = index.openCursor(range, direction);

        req.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
          if (!cursor) {
            resolve(results);
            return;
          }
          if (!advanced && skip > 0) {
            advanced = true;
            cursor.advance(skip);
            return;
          }
          results.push(cursor.value as WordEntry);
          if (results.length >= pageSize) {
            resolve(results);
            return;
          }
          cursor.continue();
        };
        req.onerror = () => reject(req.error);
        tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
      });

      return { words, totalCount };
    }

    // General filtered scan (for search terms or combined filters)
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readonly');
      const store = tx.objectStore(WORDS_STORE);
      let cursorSource: IDBObjectStore | IDBIndex = store;
      let range: IDBKeyRange | null = null;

      if (hasStatus) {
        cursorSource = store.index('validationStatus');
        range = IDBKeyRange.only(filter.status!);
      } else if (exactLength !== undefined) {
        cursorSource = store.index('length');
        range = IDBKeyRange.only(exactLength);
      } else if (hasMinFreq) {
        cursorSource = store.index('frequency');
        range = IDBKeyRange.lowerBound(filter.minFrequency!);
      }

      const term = hasSearch ? filter.searchTerm.trim() : '';
      const allMatches: WordEntry[] = [];
      const MAX_SCAN_FOR_SORT = 150000;
      const cursorReq = cursorSource.openCursor(range);

      cursorReq.onsuccess = (e) => {
        const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
        if (cursor && allMatches.length < MAX_SCAN_FOR_SORT) {
          const entry = cursor.value as WordEntry;
          let matches = true;

          if (term && !entry.word.includes(term)) matches = false;
          if (matches && filter.minLetters && entry.length < filter.minLetters) matches = false;
          if (matches && filter.maxLetters && entry.length > filter.maxLetters) matches = false;
          if (matches && filter.minFrequency && entry.frequency < filter.minFrequency) matches = false;
          if (matches && hasStatus && entry.validationStatus !== filter.status) matches = false;

          if (matches) allMatches.push(entry);
          cursor.continue();
        } else {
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
          const paginated = allMatches.slice(skip, skip + pageSize);
          resolve({ words: paginated, totalCount });
        }
      };

      cursorReq.onerror = () => reject(cursorReq.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  /**
   * Get top N words by frequency for analytics charts (O(limit) instant!)
   */
  public async getTopWords(limit: number = 10): Promise<WordEntry[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([WORDS_STORE], 'readonly');
      const store = tx.objectStore(WORDS_STORE);
      const index = store.index('frequency');

      const words: WordEntry[] = [];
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
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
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
        words.sort((a, b) => b.frequency - a.frequency);
        resolve(words);
      };

      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }

  /**
   * Ultra-fast database stats using native IndexedDB index counts (no full table scan!)
   */
  public async getStats(): Promise<ExtractionStats> {
    await this.getDB();
    const [
      history,
      uniqueWordsCount,
      approvedWordsCount,
      pendingReviewCount,
      rejectedWordsCount,
      highFrequencyCount,
      cachedTotalScanned,
    ] = await Promise.all([
      this.getImportHistory(),
      this.getStoreCount(WORDS_STORE),
      this.getIndexCount('validationStatus', IDBKeyRange.only('approved')),
      this.getIndexCount('validationStatus', IDBKeyRange.only('pending')),
      this.getIndexCount('validationStatus', IDBKeyRange.only('rejected')),
      this.getIndexCount('frequency', IDBKeyRange.lowerBound(10)),
      this.getStatValue('totalWordsScanned'),
    ]);

    const totalBytesProcessed = history.reduce((acc, h) => acc + (h.fileSize || 0), 0);
    const historyScannedSum = history.reduce((acc, h) => acc + (h.extractedWords || 0), 0);

    // Derive totalWordsScanned cleanly without scanning 440k rows
    const totalWordsScanned =
      cachedTotalScanned !== null && cachedTotalScanned >= uniqueWordsCount
        ? cachedTotalScanned
        : Math.max(uniqueWordsCount, historyScannedSum);

    const duplicateWordsRemoved = Math.max(0, totalWordsScanned - uniqueWordsCount);

    return {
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
    };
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
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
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
        list.sort((a, b) => b.id.localeCompare(a.id));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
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
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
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
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
  }
}

export const dbService = new DatabaseService();
