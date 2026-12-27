import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { VocabularyTable } from './components/VocabularyTable';
import { WordValidationView } from './components/WordValidationView';
import { FrequencyAnalysisView } from './components/FrequencyAnalysisView';
import { WordchinCompatibilityView } from './components/WordchinCompatibilityView';
import { ExportView } from './components/ExportView';
import { SettingsView } from './components/SettingsView';
import { PasteTextModal } from './components/PasteTextModal';
import { AddWordModal } from './components/AddWordModal';
import {
  ExtractionStats,
  LiveProcessingState,
  ImportFileRecord,
  WordEntry,
  WordFilter,
  ValidationStatus,
  ExtractionConfig,
} from './types';
import { dbService } from './services/db';
import { DEFAULT_EXTRACTION_CONFIG } from './utils/persianNormalizer';
import { createExtractionWorker } from './workers/workerCode';
import { SAMPLE_TEXTS } from './data/sampleTexts';

export default function App() {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [isDbConnected, setIsDbConnected] = useState<boolean>(false);
  const [isPasteModalOpen, setIsPasteModalOpen] = useState<boolean>(false);
  const [isAddWordModalOpen, setIsAddWordModalOpen] = useState<boolean>(false);
  const [globalSearchTerm, setGlobalSearchTerm] = useState<string>('');

  // Configuration (one-time migration from minLength 4 -> 3 for existing users)
  const [config, setConfig] = useState<ExtractionConfig>(() => {
    const saved = localStorage.getItem('wordchin_config');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as ExtractionConfig;
        if (localStorage.getItem('wordchin_min3_migrated') !== '1' && parsed.minimumWordLength === 4) {
          parsed.minimumWordLength = 3;
          localStorage.setItem('wordchin_config', JSON.stringify(parsed));
          localStorage.setItem('wordchin_min3_migrated', '1');
        }
        return parsed;
      } catch {
        return DEFAULT_EXTRACTION_CONFIG;
      }
    }
    localStorage.setItem('wordchin_min3_migrated', '1');
    return DEFAULT_EXTRACTION_CONFIG;
  });

  // Selected files queue for extraction
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  // Statistics
  const [stats, setStats] = useState<ExtractionStats>({
    totalFilesCount: 0,
    totalBytesProcessed: 0,
    totalWordsScanned: 0,
    totalAcceptedWords: 0,
    uniqueWordsCount: 0,
    duplicateWordsRemoved: 0,
    rejectedShortCount: 0,
    rejectedInvalidCharsCount: 0,
    highFrequencyCount: 0,
    approvedWordsCount: 0,
    pendingReviewCount: 0,
    rejectedWordsCount: 0,
  });

  // Top words preview for dashboard chart
  const [topWords, setTopWords] = useState<WordEntry[]>([]);

  // Import history
  const [importHistory, setImportHistory] = useState<ImportFileRecord[]>([]);

  // Vocabulary Table State
  const [tableWords, setTableWords] = useState<WordEntry[]>([]);
  const [tableTotalCount, setTableTotalCount] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [filter, setFilter] = useState<WordFilter>({
    searchTerm: '',
    minLetters: undefined,
    maxLetters: undefined,
    minFrequency: undefined,
    status: 'all',
    sortBy: 'frequency',
    sortOrder: 'desc',
  });

  // Live Processing Monitor State
  const [liveState, setLiveState] = useState<LiveProcessingState>({
    isProcessing: false,
    isPaused: false,
    phase: 'idle',
    statusMessage: '',
    errorMessage: undefined,
    currentFileName: '',
    currentFileIndex: 0,
    totalFiles: 0,
    processedBytes: 0,
    totalBytes: 0,
    processingSpeedMBs: 0,
    elapsedSeconds: 0,
    extractedWordsInRun: 0,
    uniqueWordsInRun: 0,
    savedWordsInRun: 0,
    totalWordsToSave: 0,
    progressPercent: 0,
  });

  const workerRef = useRef<Worker | null>(null);
  const currentRunAccumulator = useRef<Map<string, number>>(new Map());
  const cancelSaveRef = useRef<boolean>(false);

  // Save config
  const handleUpdateConfig = (newConfig: ExtractionConfig) => {
    setConfig(newConfig);
    localStorage.setItem('wordchin_config', JSON.stringify(newConfig));
  };

  // Reload all data from IndexedDB
  const refreshAllData = useCallback(async () => {
    try {
      const [fetchedStats, history, top, tableData] = await Promise.all([
        dbService.getStats(),
        dbService.getImportHistory(),
        dbService.getTopWords(8),
        dbService.getWords(filter, page, pageSize),
      ]);

      setStats(fetchedStats);
      setImportHistory(history);
      setTopWords(top);
      setTableWords(tableData.words);
      setTableTotalCount(tableData.totalCount);
    } catch (e) {
      console.error('Failed to refresh data from IndexedDB:', e);
    }
  }, [filter, page, pageSize]);

  // Initialize DB once on mount (never re-seed on filter/page changes!)
  useEffect(() => {
    let mounted = true;
    const initApp = async () => {
      try {
        await dbService.getDB();
        if (!mounted) return;
        setIsDbConnected(true);

        const existingStats = await dbService.getStats();
        const hasSeeded = localStorage.getItem('wordchin_seeded') === '1';

        if (existingStats.uniqueWordsCount === 0 && !hasSeeded) {
          const starterWords = new Map<string, number>([
            ['زندگی', 14280],
            ['انسان', 12940],
            ['کتاب', 11510],
            ['زمان', 9830],
            ['جهان', 8420],
            ['فرهنگ', 7160],
            ['اندیشه', 6840],
            ['آسمان', 5920],
            ['دانشگاه', 5410],
            ['پرورش', 4890],
            ['بهار', 4320],
            ['امید', 3980],
            ['پیروزی', 3450],
            ['همبستگی', 3120],
            ['روشنایی', 2890],
            ['زیبایی', 2640],
            ['دانش‌آموز', 2410],
            ['کتابخانه', 2180],
            ['آرامش', 1950],
            ['آفرینش', 1780],
          ]);

          await dbService.upsertBatch(starterWords, 'واژگان پایه وردچین');
          await dbService.saveImportRecord({
            id: 'init_starter_pack',
            fileName: 'persian_starter_corpus.txt',
            fileSize: 42 * 1024 * 1024,
            extractedWords: 110530,
            uniqueWords: 20,
            date: 'امروز',
            status: 'completed',
          });
          localStorage.setItem('wordchin_seeded', '1');
        }

        if (mounted) {
          await refreshAllData();
        }
      } catch (err) {
        console.error('IndexedDB initialization error:', err);
      }
    };

    initApp();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh table and stats when filter, page, or pageSize changes
  useEffect(() => {
    if (!isDbConnected) return;
    refreshAllData();
  }, [isDbConnected, refreshAllData]);

  // Handle global search sync with table filter
  const handleGlobalSearch = (term: string) => {
    setGlobalSearchTerm(term);
    setFilter((prev) => ({ ...prev, searchTerm: term }));
    if (term.trim() && currentTab === 'dashboard') {
      setCurrentTab('database');
    }
  };

  // Handle file selection from drag-and-drop or picker
  const handleSelectFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newFiles = Array.from(files);
    setSelectedFiles((prev) => [...prev, ...newFiles]);
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Start processing files or text via Web Worker + chunked IndexedDB persistence
  const processItem = (file?: File, rawText?: string, title?: string): Promise<void> => {
    return new Promise((resolve) => {
      const fileName = file ? file.name : (title || 'متن مستقیم');
      const totalBytes = file ? file.size : new Blob([rawText || '']).size;
      const runStartedAt = performance.now();
      let settled = false;

      const finish = () => {
        if (settled) return;
        settled = true;
        if (workerRef.current) {
          workerRef.current.terminate();
          workerRef.current = null;
        }
        currentRunAccumulator.current.clear();
        resolve();
      };

      cancelSaveRef.current = false;

      setLiveState({
        isProcessing: true,
        isPaused: false,
        phase: 'extracting',
        statusMessage: `در حال استخراج از ${fileName}...`,
        errorMessage: undefined,
        currentFileName: fileName,
        currentFileIndex: 1,
        totalFiles: 1,
        processedBytes: 0,
        totalBytes,
        processingSpeedMBs: 0,
        elapsedSeconds: 0,
        extractedWordsInRun: 0,
        uniqueWordsInRun: 0,
        savedWordsInRun: 0,
        totalWordsToSave: 0,
        progressPercent: 0,
      });

      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }

      currentRunAccumulator.current.clear();
      const worker = createExtractionWorker();
      workerRef.current = worker;

      worker.onerror = (err) => {
        console.error('Worker error:', err);
        setLiveState((prev) => ({
          ...prev,
          isProcessing: false,
          isPaused: false,
          phase: 'error',
          statusMessage: 'خطا در پردازش فایل',
          errorMessage: err.message || 'خطا در اجرای Web Worker',
        }));
        finish();
      };

      worker.onmessage = async (e) => {
        const { type, ...data } = e.data;

        if (type === 'PROGRESS') {
          setLiveState((prev) => ({
            ...prev,
            phase: 'extracting',
            progressPercent: data.progressPercent,
            processedBytes: data.processedBytes,
            totalBytes: data.totalBytes,
            processingSpeedMBs: data.speedMBs,
            elapsedSeconds: data.elapsedSeconds,
            extractedWordsInRun: data.extractedWords,
            uniqueWordsInRun: data.uniqueWords,
          }));
        } else if (type === 'WORD_BATCH') {
          const batch = data.batch as Array<[string, number]>;
          for (let i = 0; i < batch.length; i++) {
            const [w, f] = batch[i];
            const cur = currentRunAccumulator.current.get(w);
            currentRunAccumulator.current.set(w, cur ? cur + f : f);
          }
        } else if (type === 'STATUS') {
          setLiveState((prev) => ({ ...prev, isPaused: data.status === 'paused' }));
        } else if (type === 'ERROR') {
          setLiveState((prev) => ({
            ...prev,
            isProcessing: false,
            isPaused: false,
            phase: 'error',
            statusMessage: 'خطا در استخراج واژگان',
            errorMessage: data.message || 'خطای نامشخص در پردازش فایل',
          }));
          finish();
        } else if (type === 'COMPLETE') {
          const totalUniqueToSave = currentRunAccumulator.current.size;

          setLiveState((prev) => ({
            ...prev,
            phase: 'saving',
            statusMessage: `در حال ذخیره‌سازی ${totalUniqueToSave.toLocaleString('fa-IR')} واژه یکتا در پایگاه داده...`,
            progressPercent: 0,
            savedWordsInRun: 0,
            totalWordsToSave: totalUniqueToSave,
          }));

          try {
            const saveResult = await dbService.upsertBatch(
              currentRunAccumulator.current,
              fileName,
              {
                defaultStatus: config.autoApproveOnImport ? 'approved' : 'pending',
                shouldCancel: () => cancelSaveRef.current,
                onProgress: (saved, total) => {
                  const pct = total > 0 ? Math.min(100, Math.round((saved / total) * 100)) : 100;
                  const elapsedSec = Math.round((performance.now() - runStartedAt) / 1000);
                  setLiveState((prev) => ({
                    ...prev,
                    phase: 'saving',
                    progressPercent: pct,
                    savedWordsInRun: saved,
                    totalWordsToSave: total,
                    elapsedSeconds: elapsedSec,
                    statusMessage: `در حال ذخیره‌سازی در پایگاه داده (${saved.toLocaleString('fa-IR')} از ${total.toLocaleString('fa-IR')})`,
                  }));
                },
              }
            );

            if (saveResult.cancelled) {
              setLiveState((prev) => ({
                ...prev,
                isProcessing: false,
                isPaused: false,
                phase: 'idle',
                statusMessage: 'ذخیره‌سازی لغو شد',
              }));
              await refreshAllData();
              finish();
              return;
            }

            const totalElapsedSec = Math.round(((performance.now() - runStartedAt) / 1000) * 10) / 10;

            const historyRecord: ImportFileRecord = {
              id: 'import_' + Date.now(),
              fileName,
              fileSize: totalBytes,
              extractedWords: data.stats.totalAcceptedWords,
              uniqueWords: data.stats.uniqueWordsCount,
              date: new Date().toLocaleDateString('fa-IR'),
              status: 'completed',
              durationSeconds: totalElapsedSec,
            };
            await dbService.saveImportRecord(historyRecord);

            setLiveState((prev) => ({
              ...prev,
              isProcessing: false,
              isPaused: false,
              phase: 'completed',
              progressPercent: 100,
              elapsedSeconds: Math.round(totalElapsedSec),
              statusMessage: `تکمیل شد — ${data.stats.uniqueWordsCount.toLocaleString('fa-IR')} واژه یکتا ذخیره شد`,
            }));

            await refreshAllData();
          } catch (err) {
            console.error('Failed to save words to IndexedDB:', err);
            setLiveState((prev) => ({
              ...prev,
              isProcessing: false,
              isPaused: false,
              phase: 'error',
              statusMessage: 'خطا در ذخیره‌سازی در پایگاه داده',
              errorMessage:
                err instanceof Error ? err.message : 'خطا در ذخیره واژگان در IndexedDB',
            }));
          } finally {
            finish();
          }
        } else if (type === 'CANCELLED') {
          setLiveState((prev) => ({
            ...prev,
            isProcessing: false,
            isPaused: false,
            phase: 'idle',
            statusMessage: 'پردازش لغو شد',
          }));
          finish();
        }
      };

      worker.postMessage({
        command: 'START',
        payload: {
          file,
          rawText,
          fileName,
          config,
        },
      });
    });
  };

  // Start extraction of selected files sequentially
  const handleStartExtraction = async () => {
    if (selectedFiles.length === 0 || liveState.isProcessing) return;

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      await processItem(file);
    }

    setSelectedFiles([]);
  };

  // Pause / Resume extraction
  const handlePauseResume = () => {
    if (!workerRef.current || !liveState.isProcessing) return;
    if (liveState.isPaused) {
      workerRef.current.postMessage({ command: 'RESUME' });
    } else {
      workerRef.current.postMessage({ command: 'PAUSE' });
    }
  };

  // Cancel extraction (works during BOTH extraction and IndexedDB saving!)
  const handleCancelExtraction = () => {
    if (!liveState.isProcessing) return;
    cancelSaveRef.current = true;
    if (workerRef.current) {
      workerRef.current.postMessage({ command: 'CANCEL' });
    }
  };

  // Process text pasted from modal
  const handlePasteSubmit = async (text: string, title: string) => {
    await processItem(undefined, text, title);
  };

  // Load sample texts directly into file queue
  const handleLoadSampleText = () => {
    const sampleFiles = SAMPLE_TEXTS.map((sample) => {
      const blob = new Blob([sample.content], { type: 'text/plain;charset=utf-8' });
      return new File([blob], `${sample.id}.txt`, { type: 'text/plain' });
    });
    setSelectedFiles((prev) => [...prev, ...sampleFiles]);
  };

  // Word actions
  const handleDeleteWord = async (word: string) => {
    await dbService.deleteWord(word);
    await refreshAllData();
  };

  const handleBulkDelete = async (words: string[]) => {
    await dbService.bulkDelete(words);
    await refreshAllData();
  };

  const handleUpdateStatus = async (word: string, status: ValidationStatus) => {
    await dbService.updateStatus(word, status);
    await refreshAllData();
  };

  const handleBulkUpdateStatus = async (words: string[], status: ValidationStatus) => {
    await dbService.bulkUpdateStatus(words, status);
    await refreshAllData();
  };

  const handleAddManualWord = async (
    word: string,
    status: ValidationStatus,
    frequency: number
  ) => {
    await dbService.addManualWord(word, status, frequency);
    await refreshAllData();
  };

  const handleDeleteHistoryItem = async (id: string) => {
    await dbService.deleteImportRecord(id);
    await refreshAllData();
  };

  // Export filtered words from table
  const handleExportFiltered = () => {
    const content = tableWords.map((w) => `${w.word},${w.length},${w.frequency}`).join('\n');
    const blob = new Blob(['\uFEFFواژه,تعداد حروف,فراوانی\n' + content], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wordchin_filtered_words.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
      {/* Top Application Header */}
      <Header
        currentTab={currentTab}
        onSearch={handleGlobalSearch}
        searchTerm={globalSearchTerm}
        onOpenSettings={() => setCurrentTab('settings')}
        totalWords={stats.uniqueWordsCount}
      />

      <div className="flex-1 flex overflow-hidden">
        {/* Left/Right Sidebar Navigation */}
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          isDbConnected={isDbConnected}
          totalUniqueWords={stats.uniqueWordsCount}
        />

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6 bg-[#0E1524]/60">
          <div className="max-w-7xl mx-auto">
            {currentTab === 'dashboard' && (
              <DashboardView
                stats={stats}
                liveState={liveState}
                importHistory={importHistory}
                topWords={topWords}
                selectedFiles={selectedFiles}
                onSelectFiles={handleSelectFiles}
                onRemoveFile={handleRemoveFile}
                onStartExtraction={handleStartExtraction}
                onPauseResumeExtraction={handlePauseResume}
                onCancelExtraction={handleCancelExtraction}
                onOpenPasteModal={() => setIsPasteModalOpen(true)}
                onLoadSampleText={handleLoadSampleText}
                onViewDatabase={() => setCurrentTab('database')}
                onDeleteHistoryItem={handleDeleteHistoryItem}
              />
            )}

            {currentTab === 'import' && (
              <div className="space-y-6">
                <DashboardView
                  stats={stats}
                  liveState={liveState}
                  importHistory={importHistory}
                  topWords={topWords}
                  selectedFiles={selectedFiles}
                  onSelectFiles={handleSelectFiles}
                  onRemoveFile={handleRemoveFile}
                  onStartExtraction={handleStartExtraction}
                  onPauseResumeExtraction={handlePauseResume}
                  onCancelExtraction={handleCancelExtraction}
                  onOpenPasteModal={() => setIsPasteModalOpen(true)}
                  onLoadSampleText={handleLoadSampleText}
                  onViewDatabase={() => setCurrentTab('database')}
                  onDeleteHistoryItem={handleDeleteHistoryItem}
                />
              </div>
            )}

            {currentTab === 'extraction' && (
              <div className="space-y-6">
                <DashboardView
                  stats={stats}
                  liveState={liveState}
                  importHistory={importHistory}
                  topWords={topWords}
                  selectedFiles={selectedFiles}
                  onSelectFiles={handleSelectFiles}
                  onRemoveFile={handleRemoveFile}
                  onStartExtraction={handleStartExtraction}
                  onPauseResumeExtraction={handlePauseResume}
                  onCancelExtraction={handleCancelExtraction}
                  onOpenPasteModal={() => setIsPasteModalOpen(true)}
                  onLoadSampleText={handleLoadSampleText}
                  onViewDatabase={() => setCurrentTab('database')}
                  onDeleteHistoryItem={handleDeleteHistoryItem}
                />
              </div>
            )}

            {currentTab === 'database' && (
              <VocabularyTable
                words={tableWords}
                totalCount={tableTotalCount}
                filter={filter}
                onFilterChange={(newF) => {
                  setFilter((prev) => ({ ...prev, ...newF }));
                  setPage(1);
                }}
                page={page}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={(newSize) => {
                  setPageSize(newSize);
                  setPage(1);
                }}
                onDeleteWord={handleDeleteWord}
                onBulkDelete={handleBulkDelete}
                onUpdateStatus={handleUpdateStatus}
                onBulkUpdateStatus={handleBulkUpdateStatus}
                onOpenAddModal={() => setIsAddWordModalOpen(true)}
                onExportFiltered={handleExportFiltered}
              />
            )}

            {currentTab === 'validation' && (
              <WordValidationView
                onUpdateStatus={handleUpdateStatus}
                onBulkUpdateStatus={handleBulkUpdateStatus}
                onRefreshAll={refreshAllData}
                onGoToDatabase={() => setCurrentTab('database')}
              />
            )}

            {currentTab === 'frequency' && <FrequencyAnalysisView />}

            {currentTab === 'wordchin' && (
              <WordchinCompatibilityView onDataChanged={refreshAllData} />
            )}

            {currentTab === 'export' && (
              <ExportView config={config} onDataReset={refreshAllData} />
            )}

            {currentTab === 'settings' && (
              <SettingsView config={config} onUpdateConfig={handleUpdateConfig} />
            )}
          </div>
        </main>
      </div>

      {/* Bottom Sticky Status Bar matching the screenshot */}
      <footer className="h-8 bg-[#090D16] border-t border-slate-800/80 px-4 flex items-center justify-between text-[11px] text-slate-400 select-none shrink-0">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
            <span className="text-slate-300 font-medium">پایگاه داده IndexedDB: متصل</span>
          </span>
          <span className="hidden sm:inline text-slate-500">|</span>
          <span className="hidden sm:inline font-mono">
            واژگان یکتا: {stats.uniqueWordsCount.toLocaleString('fa-IR')}
          </span>
          <span className="hidden md:inline text-slate-500">|</span>
          <span className="hidden md:inline">پردازش: وب‌ورکر موازی (Chunked Stream)</span>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-emerald-400 font-medium">سیستم آماده (System Ready)</span>
          <span className="text-slate-500">|</span>
          <span className="font-mono text-slate-300">UTF-8 Encoding</span>
        </div>
      </footer>

      {/* Modals */}
      <PasteTextModal
        isOpen={isPasteModalOpen}
        onClose={() => setIsPasteModalOpen(false)}
        onSubmit={handlePasteSubmit}
      />

      <AddWordModal
        isOpen={isAddWordModalOpen}
        onClose={() => setIsAddWordModalOpen(false)}
        onAdd={handleAddManualWord}
      />
    </div>
  );
}
