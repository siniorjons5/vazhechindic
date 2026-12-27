import React from 'react';
import {
  FileText,
  UploadCloud,
  Play,
  Pause,
  XCircle,
  FileSpreadsheet,
  Clock,
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import {
  ExtractionStats,
  LiveProcessingState,
  ImportFileRecord,
  WordEntry,
} from '../types';

interface DashboardViewProps {
  stats: ExtractionStats;
  liveState: LiveProcessingState;
  importHistory: ImportFileRecord[];
  topWords: WordEntry[];
  selectedFiles: File[];
  onSelectFiles: (files: FileList | null) => void;
  onRemoveFile: (index: number) => void;
  onStartExtraction: () => void;
  onPauseResumeExtraction: () => void;
  onCancelExtraction: () => void;
  onOpenPasteModal: () => void;
  onLoadSampleText: () => void;
  onViewDatabase: () => void;
  onDeleteHistoryItem: (id: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  stats,
  liveState,
  importHistory,
  topWords,
  selectedFiles,
  onSelectFiles,
  onRemoveFile,
  onStartExtraction,
  onPauseResumeExtraction,
  onCancelExtraction,
  onOpenPasteModal,
  onLoadSampleText,
  onViewDatabase,
  onDeleteHistoryItem,
}) => {
  const formatBytes = (bytes: number): string => {
    if (!bytes || bytes === 0) return '۰ بایت';
    const k = 1024;
    const sizes = ['بایت', 'کیلوبایت', 'مگابایت', 'گیگابایت'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    const val = parseFloat((bytes / Math.pow(k, i)).toFixed(1));
    return `${val.toLocaleString('fa-IR')} ${sizes[i]}`;
  };

  const formatSeconds = (sec: number): string => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Max frequency for bar chart calculation
  const maxFreq = topWords.length > 0 ? Math.max(...topWords.map((w) => w.frequency), 1) : 1;

  return (
    <div className="space-y-6">
      {/* 4 Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Extracted Words */}
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden group hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium text-slate-300">کل واژگان شناسایی‌شده</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl lg:text-3xl font-black text-white tabular-nums tracking-tight">
            {stats.totalWordsScanned.toLocaleString('fa-IR')}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>تکرار کل کلمات ورودی</span>
          </div>
        </div>

        {/* Unique Words */}
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden group hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium text-slate-300">واژگان یکتا (حداقل ۳ حرف)</span>
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl lg:text-3xl font-black text-cyan-300 tabular-nums tracking-tight">
            {stats.uniqueWordsCount.toLocaleString('fa-IR')}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>بانک واژگان یکتای ذخیره‌شده</span>
          </div>
        </div>

        {/* Approved Words */}
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden group hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium text-slate-300">واژگان تأییدشده</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl lg:text-3xl font-black text-emerald-400 tabular-nums tracking-tight">
            {stats.approvedWordsCount.toLocaleString('fa-IR')}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>معتبر برای استفاده در بازی وردچین</span>
          </div>
        </div>

        {/* Pending Review Words */}
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden group hover:border-slate-700 transition-all">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium text-slate-300">در انتظار بازبینی</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl lg:text-3xl font-black text-amber-400 tabular-nums tracking-tight">
            {stats.pendingReviewCount.toLocaleString('fa-IR')}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>استخراج خام نیازمند ارزیابی</span>
          </div>
        </div>
      </div>

      {/* Middle Row: Left (Import Panel) & Right (Live Monitor + Top Words) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Import & Process Text Sources (7 cols) */}
        <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 mb-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <UploadCloud className="w-4 h-4 text-emerald-400" />
                <span>ورود و پردازش منابع متنی</span>
              </h2>
              <button
                onClick={onLoadSampleText}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20 transition-colors"
                title="بارگذاری نمونه متون فارسی برای تست فوری"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>بارگذاری فایل‌های نمونه</span>
              </button>
            </div>

            {/* Drag & Drop Zone */}
            <label className="border-2 border-dashed border-slate-700 hover:border-emerald-500/60 bg-slate-900/40 hover:bg-slate-900/70 rounded-2xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all text-center group">
              <input
                type="file"
                multiple
                accept=".txt,.csv,.json,text/plain,text/csv,application/json"
                onChange={(e) => onSelectFiles(e.target.files)}
                className="hidden"
                disabled={liveState.isProcessing}
              />
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform mb-3">
                <UploadCloud className="w-6 h-6" />
              </div>
              <div className="text-sm font-bold text-slate-200 mb-1">
                فایل‌ها را به اینجا بکشید یا برای انتخاب کلیک کنید
              </div>
              <div className="text-xs text-slate-400 mb-2">
                پشتیبانی از فایل‌های متنی بسیار حجیم (صدها مگابایت) با پردازش قطعه‌بندی Chunk
              </div>
              <div className="text-[11px] font-mono text-slate-400 bg-slate-800/80 px-2.5 py-0.5 rounded-full border border-slate-700/60">
                TXT, CSV, JSON (UTF-8)
              </div>
            </label>

            {/* Selected Files Queue */}
            <div className="mt-4 space-y-2">
              <div className="text-xs font-semibold text-slate-400 flex items-center justify-between">
                <span>صف فایل‌های آماده پردازش ({selectedFiles.length.toLocaleString('fa-IR')} فایل):</span>
                {selectedFiles.length > 0 && (
                  <span className="text-[11px] text-slate-400 font-mono">
                    حجم کل: {formatBytes(selectedFiles.reduce((acc, f) => acc + f.size, 0))}
                  </span>
                )}
              </div>

              {selectedFiles.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-900/30 border border-slate-800/80 text-center text-xs text-slate-400">
                  هنوز فایلی انتخاب نشده است. فایل‌های متنی خود را اضافه کنید یا از دکمه «بارگذاری فایل‌های نمونه» استفاده نمایید.
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                  {selectedFiles.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between p-2.5 bg-slate-900/60 border border-slate-800 rounded-xl text-xs hover:border-slate-700 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="font-medium text-slate-200 truncate">{file.name}</span>
                        <span className="text-[11px] text-slate-400 font-mono shrink-0">
                          ({formatBytes(file.size)})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-emerald-400 font-medium bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          آماده
                        </span>
                        {!liveState.isProcessing && (
                          <button
                            onClick={() => onRemoveFile(idx)}
                            className="text-slate-400 hover:text-rose-400 p-1 rounded transition-colors"
                            title="حذف از صف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-5 pt-4 border-t border-slate-800 flex items-center justify-between gap-3 flex-wrap">
            <button
              onClick={onOpenPasteModal}
              disabled={liveState.isProcessing}
              className="px-4 py-2.5 rounded-xl border border-slate-700 hover:border-slate-600 bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 transition-colors flex items-center gap-2"
            >
              <FileText className="w-4 h-4 text-emerald-400" />
              <span>جای‌گذاری مستقیم متن (Paste)</span>
            </button>

            <button
              onClick={onStartExtraction}
              disabled={selectedFiles.length === 0 || liveState.isProcessing}
              className="px-6 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-bold text-xs disabled:opacity-50 disabled:pointer-events-none transition-all shadow-lg shadow-emerald-950 flex items-center gap-2"
            >
              <Play className="w-4 h-4 fill-emerald-950" />
              <span>شروع استخراج واژگان</span>
            </button>
          </div>
        </div>

        {/* Right Column: Live Monitor (Top) + Most Frequent Words (Bottom) (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Processing Monitor */}
          <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 mb-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    liveState.isProcessing
                      ? liveState.isPaused
                        ? 'bg-amber-400'
                        : 'bg-emerald-400 animate-pulse'
                      : 'bg-slate-500'
                  }`}
                />
                <span>نمایشگر لحظه‌ای پردازش</span>
              </h2>
              <div className={`text-xs font-medium ${liveState.phase === 'error' ? 'text-rose-400' : liveState.phase === 'saving' ? 'text-cyan-400' : 'text-slate-400'}`}>
                {liveState.phase === 'error'
                  ? 'خطا رخ داد'
                  : liveState.isProcessing
                    ? liveState.isPaused
                      ? 'متوقف شده (Pause)'
                      : liveState.phase === 'saving'
                        ? 'در حال ذخیره‌سازی در دیتابیس...'
                        : 'در حال استخراج...'
                    : liveState.phase === 'completed'
                      ? 'تکمیل شد'
                      : 'آماده به کار'}
              </div>
            </div>

            {liveState.errorMessage && (
              <div className="mb-3 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{liveState.errorMessage}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-400 truncate pl-2">
                    {liveState.statusMessage || (
                      <>
                        وظیفه جاری:{' '}
                        <span className="text-slate-200 font-medium">
                          {liveState.isProcessing
                            ? liveState.currentFileName || 'استخراج متون فارسی'
                            : 'آماده برای دریافت فایل'}
                        </span>
                      </>
                    )}
                  </span>
                  <span className="font-mono font-bold text-emerald-400 shrink-0">
                    {liveState.progressPercent}%
                  </span>
                </div>
                {/* Progress Bar */}
                <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                  <div
                    className={`h-full transition-all duration-200 ${
                      liveState.phase === 'saving'
                        ? 'bg-gradient-to-r from-cyan-500 to-emerald-400'
                        : liveState.phase === 'error'
                          ? 'bg-rose-500'
                          : 'bg-gradient-to-r from-teal-500 to-emerald-400'
                    }`}
                    style={{ width: `${liveState.progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Real-time Telemetry Grid */}
              <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                <div className="p-2.5 bg-slate-900/60 rounded-xl border border-slate-800/80">
                  <div className="text-[11px] text-slate-400">
                    {liveState.phase === 'saving' ? 'ذخیره در پایگاه داده' : 'حجم پردازش‌شده'}
                  </div>
                  <div className="tabular-nums font-semibold text-slate-200 mt-0.5">
                    {liveState.phase === 'saving' && liveState.totalWordsToSave
                      ? `${(liveState.savedWordsInRun || 0).toLocaleString('fa-IR')} / ${liveState.totalWordsToSave.toLocaleString('fa-IR')}`
                      : `${formatBytes(liveState.processedBytes)} / ${formatBytes(liveState.totalBytes)}`}
                  </div>
                </div>

                <div className="p-2.5 bg-slate-900/60 rounded-xl border border-slate-800/80">
                  <div className="text-[11px] text-slate-400">سرعت پردازش</div>
                  <div className="tabular-nums font-semibold text-emerald-400 mt-0.5">
                    {liveState.processingSpeedMBs.toLocaleString('fa-IR')} مگابایت/ثانیه
                  </div>
                </div>

                <div className="p-2.5 bg-slate-900/60 rounded-xl border border-slate-800/80">
                  <div className="text-[11px] text-slate-400">کلمات استخراج‌شده</div>
                  <div className="tabular-nums font-semibold text-slate-200 mt-0.5">
                    {liveState.extractedWordsInRun.toLocaleString('fa-IR')}
                  </div>
                </div>

                <div className="p-2.5 bg-slate-900/60 rounded-xl border border-slate-800/80">
                  <div className="text-[11px] text-slate-400">زمان سپری‌شده</div>
                  <div className="font-mono font-semibold text-slate-200 mt-0.5">
                    {formatSeconds(liveState.elapsedSeconds)}
                  </div>
                </div>
              </div>

              {/* Pause / Cancel Buttons */}
              {liveState.isProcessing && (
                <div className="pt-2 flex items-center justify-end gap-2">
                  {liveState.phase !== 'saving' && (
                    <button
                      onClick={onPauseResumeExtraction}
                      className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors flex items-center gap-1.5"
                    >
                      {liveState.isPaused ? (
                        <>
                          <Play className="w-3.5 h-3.5 fill-slate-200" />
                          <span>ادامه</span>
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-slate-200" />
                          <span>توقف موقت</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    onClick={onCancelExtraction}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold transition-colors flex items-center gap-1.5"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>لغو عملیات</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Most Frequent Persian Words (Top 6 Chart) */}
          <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 mb-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>بیشترین فراوانی واژگان فارسی</span>
              </h2>
              <button
                onClick={onViewDatabase}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1"
              >
                <span>مشاهده همه</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {topWords.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                هنوز واژه‌ای استخراج نشده است. فایلی را بارگذاری کنید تا نمودار بسامد واژگان نمایش داده شود.
              </div>
            ) : (
              <div className="space-y-2.5">
                {topWords.slice(0, 6).map((item, idx) => {
                  const widthPercent = Math.max(12, Math.round((item.frequency / maxFreq) * 100));
                  return (
                    <div key={item.word} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-100 flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 font-mono">#{idx + 1}</span>
                          <span>{item.word}</span>
                        </span>
                        <span className="font-mono text-emerald-400 font-semibold">
                          {item.frequency.toLocaleString('fa-IR')}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-300"
                          style={{ width: `${widthPercent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Section: Recent Import History */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800/80 mb-4">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              <span>تاریخچه پردازش منابع متنی</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              گزارش فایل‌های وارد شده و کلمات استخراج‌شده در مرورگر
            </p>
          </div>
          <button
            onClick={onViewDatabase}
            className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors"
          >
            ورود به بانک واژگان
          </button>
        </div>

        {importHistory.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            هنوز فایلی پردازش نشده است.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-semibold">
                  <th className="pb-2.5 pr-2">نام منبع / فایل</th>
                  <th className="pb-2.5">حجم</th>
                  <th className="pb-2.5">کلمات استخراج‌شده</th>
                  <th className="pb-2.5">تاریخ پردازش</th>
                  <th className="pb-2.5">وضعیت</th>
                  <th className="pb-2.5 pl-2 text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {importHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-900/40 transition-colors">
                    <td className="py-3 pr-2 font-medium text-slate-200">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-400" />
                        <span>{item.fileName}</span>
                      </div>
                    </td>
                    <td className="py-3 font-mono text-slate-400">{formatBytes(item.fileSize)}</td>
                    <td className="py-3 font-mono text-emerald-400 font-semibold">
                      {item.extractedWords.toLocaleString('fa-IR')}
                    </td>
                    <td className="py-3 text-slate-400">{item.date}</td>
                    <td className="py-3">
                      <span className="text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        تکمیل شد
                      </span>
                    </td>
                    <td className="py-3 pl-2 text-left">
                      <button
                        onClick={() => onDeleteHistoryItem(item.id)}
                        className="text-slate-400 hover:text-rose-400 p-1 rounded transition-colors"
                        title="حذف سابقه"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
