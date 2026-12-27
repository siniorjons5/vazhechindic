import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckSquare,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Sparkles,
  RefreshCw,
  CheckCheck,
} from 'lucide-react';
import { WordEntry, ValidationStatus } from '../types';
import { dbService } from '../services/db';

interface WordValidationViewProps {
  onUpdateStatus: (word: string, status: ValidationStatus) => Promise<void>;
  onBulkUpdateStatus: (words: string[], status: ValidationStatus) => Promise<void>;
  onRefreshAll?: () => Promise<void>;
  onGoToDatabase: () => void;
}

export const WordValidationView: React.FC<WordValidationViewProps> = ({
  onUpdateStatus,
  onBulkUpdateStatus,
  onRefreshAll,
}) => {
  const [filterMode, setFilterMode] = useState<'pending' | 'single_freq' | 'long_words' | 'with_zwnj'>('pending');
  const [words, setWords] = useState<WordEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [bulkProgress, setBulkProgress] = useState<{
    running: boolean;
    updated: number;
    total: number;
  }>({ running: false, updated: 0, total: 0 });

  const loadWords = useCallback(async () => {
    setLoading(true);
    try {
      const [counts, queue] = await Promise.all([
        dbService.getStatusCounts(),
        dbService.getValidationQueue(filterMode, 100),
      ]);
      setStats(counts);
      setWords(queue);
    } finally {
      setLoading(false);
    }
  }, [filterMode]);

  useEffect(() => {
    loadWords();
  }, [loadWords]);

  const handleApprove = async (word: string) => {
    await onUpdateStatus(word, 'approved');
    setWords((prev) => prev.filter((w) => w.word !== word));
    setStats((prev) => ({
      ...prev,
      pending: Math.max(0, prev.pending - 1),
      approved: prev.approved + 1,
    }));
  };

  const handleReject = async (word: string) => {
    await onUpdateStatus(word, 'rejected');
    setWords((prev) => prev.filter((w) => w.word !== word));
    setStats((prev) => ({
      ...prev,
      pending: Math.max(0, prev.pending - 1),
      rejected: prev.rejected + 1,
    }));
  };

  const handleApproveAllVisible = async () => {
    if (words.length === 0 || bulkProgress.running) return;
    const wordList = words.map((w) => w.word);
    await onBulkUpdateStatus(wordList, 'approved');
    await loadWords();
  };

  const handleApproveAllPending = async () => {
    if (stats.pending === 0 || bulkProgress.running) return;
    if (
      !confirm(
        `آیا مطمئن هستید که می‌خواهید تمام ${stats.pending.toLocaleString('fa-IR')} واژه در انتظار بررسی را یکجا تأیید کنید؟`
      )
    ) {
      return;
    }

    setBulkProgress({ running: true, updated: 0, total: stats.pending });
    try {
      await dbService.bulkUpdateAllStatus('approved', 'pending', (updated, total) => {
        setBulkProgress({ running: true, updated, total });
      });
      await loadWords();
      if (onRefreshAll) await onRefreshAll();
    } finally {
      setBulkProgress({ running: false, updated: 0, total: 0 });
    }
  };

  const bulkPct =
    bulkProgress.total > 0
      ? Math.min(100, Math.round((bulkProgress.updated / bulkProgress.total) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Header and Explanation */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-emerald-400" />
              <span>مرکز ارزیابی و اعتبارسنجی واژگان</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              اگر از صحت لیست واژگان خود مطمئن هستید، می‌توانید همه واژگان را با یک کلیک به‌صورت یکجا تأیید کنید یا برای بررسی دقیق‌تر، از صف بازبینی سریع استفاده نمایید.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              onClick={handleApproveAllPending}
              disabled={stats.pending === 0 || bulkProgress.running}
              className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 disabled:pointer-events-none text-emerald-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950 transition-colors whitespace-nowrap"
            >
              <CheckCheck className="w-4 h-4" />
              <span>
                تأیید یکجای همه ({stats.pending.toLocaleString('fa-IR')})
              </span>
            </button>

            <button
              onClick={handleApproveAllVisible}
              disabled={words.length === 0 || bulkProgress.running}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:pointer-events-none text-slate-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>تأیید ۱۰۰ مورد فعلی</span>
            </button>
          </div>
        </div>

        {/* Live Bulk Approval Progress Bar */}
        {bulkProgress.running && (
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-300 font-semibold">
                در حال تأیید یکجای واژگان ({bulkProgress.updated.toLocaleString('fa-IR')} از{' '}
                {bulkProgress.total.toLocaleString('fa-IR')})...
              </span>
              <span className="font-mono font-bold text-emerald-300">{bulkPct}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 transition-all duration-150"
                style={{ width: `${bulkPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Status Counters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 text-xs">
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-amber-400 font-semibold">در انتظار بررسی</div>
              <div className="text-[11px] text-slate-400">نیازمند بازبینی یا تأیید یکجا</div>
            </div>
            <div className="text-xl font-bold tabular-nums text-amber-300">
              {stats.pending.toLocaleString('fa-IR')}
            </div>
          </div>

          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-emerald-400 font-semibold">تأییدشده قطعی</div>
              <div className="text-[11px] text-slate-400">واژگان معتبر بازی وردچین</div>
            </div>
            <div className="text-xl font-bold tabular-nums text-emerald-300">
              {stats.approved.toLocaleString('fa-IR')}
            </div>
          </div>

          <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-rose-400 font-semibold">رد شده / نامعتبر</div>
              <div className="text-[11px] text-slate-400">خطاهای تایپی و کلمات نامفهوم</div>
            </div>
            <div className="text-xl font-bold tabular-nums text-rose-300">
              {stats.rejected.toLocaleString('fa-IR')}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <button
          onClick={() => setFilterMode('pending')}
          className={`px-3.5 py-2 rounded-xl font-medium transition-colors whitespace-nowrap shrink-0 ${
            filterMode === 'pending'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-[#111827] text-slate-400 hover:text-slate-200 border border-slate-800'
          }`}
        >
          صف انتظار بررسی ({stats.pending.toLocaleString('fa-IR')})
        </button>

        <button
          onClick={() => setFilterMode('single_freq')}
          className={`px-3.5 py-2 rounded-xl font-medium transition-colors whitespace-nowrap shrink-0 ${
            filterMode === 'single_freq'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-[#111827] text-slate-400 hover:text-slate-200 border border-slate-800'
          }`}
        >
          کلمات با بسامد ۱ (احتمال خطای املایی)
        </button>

        <button
          onClick={() => setFilterMode('long_words')}
          className={`px-3.5 py-2 rounded-xl font-medium transition-colors whitespace-nowrap shrink-0 ${
            filterMode === 'long_words'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-[#111827] text-slate-400 hover:text-slate-200 border border-slate-800'
          }`}
        >
          کلمات بسیار بلند (۸+ حرف)
        </button>

        <button
          onClick={() => setFilterMode('with_zwnj')}
          className={`px-3.5 py-2 rounded-xl font-medium transition-colors whitespace-nowrap shrink-0 ${
            filterMode === 'with_zwnj'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-[#111827] text-slate-400 hover:text-slate-200 border border-slate-800'
          }`}
        >
          کلمات دارای نیم‌فاصله
        </button>
      </div>

      {/* Words Quick Review Grid */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
          <div className="text-xs text-slate-300 font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>پیش‌نمایش صف بررسی سریع (۱۰۰ مورد اول):</span>
          </div>
          <button
            onClick={loadWords}
            className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تازه‌سازی</span>
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">
            در حال بارگذاری واژگان...
          </div>
        ) : words.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <div className="text-sm font-bold text-slate-200">
              هیچ واژه‌ای در این دسته برای بررسی وجود ندارد!
            </div>
            <p className="text-xs text-slate-400">
              تمام کلمات پردازش و دسته‌بندی شده‌اند.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {words.map((item) => (
              <div
                key={item.word}
                className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl flex items-center justify-between gap-3 text-xs hover:border-slate-700 transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-100 text-sm truncate">{item.word}</div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1 tabular-nums">
                    <span>{item.length} حرف</span>
                    <span>·</span>
                    <span>بسامد: {item.frequency.toLocaleString('fa-IR')}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleApprove(item.word)}
                    className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition-colors"
                    title="تأیید واژه"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleReject(item.word)}
                    className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                    title="رد واژه (نامعتبر)"
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Architecture note */}
      <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800/80 text-xs text-slate-400 flex items-start gap-3">
        <HelpCircle className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-semibold text-slate-200">
            تأیید خودکار هنگام ورود فایل
          </div>
          <p className="leading-relaxed">
            برای فایل‌هایی که از منابع معتبر واژگان تهیه شده‌اند، می‌توانید در بخش{' '}
            <span className="text-emerald-400 font-medium">تنظیمات پردازش</span> گزینه «تأیید خودکار واژگان هنگام ورود فایل» را فعال کنید تا کلمات مستقیماً با وضعیت تأییدشده ذخیره شوند.
          </p>
        </div>
      </div>
    </div>
  );
};
