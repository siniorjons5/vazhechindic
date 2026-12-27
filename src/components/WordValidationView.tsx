import React, { useState, useEffect } from 'react';
import {
  CheckSquare,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Sparkles,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { WordEntry, ValidationStatus } from '../types';
import { dbService } from '../services/db';

interface WordValidationViewProps {
  onUpdateStatus: (word: string, status: ValidationStatus) => Promise<void>;
  onBulkUpdateStatus: (words: string[], status: ValidationStatus) => Promise<void>;
  onGoToDatabase: () => void;
}

export const WordValidationView: React.FC<WordValidationViewProps> = ({
  onUpdateStatus,
  onBulkUpdateStatus,
  onGoToDatabase,
}) => {
  const [filterMode, setFilterMode] = useState<'pending' | 'single_freq' | 'long_words' | 'with_zwnj'>('pending');
  const [words, setWords] = useState<WordEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ pending: 0, approved: 0, rejected: 0 });

  const loadWords = async () => {
    setLoading(true);
    try {
      const all = await dbService.getAllWords();
      const pCount = all.filter((w) => w.validationStatus === 'pending').length;
      const aCount = all.filter((w) => w.validationStatus === 'approved').length;
      const rCount = all.filter((w) => w.validationStatus === 'rejected').length;
      setStats({ pending: pCount, approved: aCount, rejected: rCount });

      let filtered: WordEntry[] = [];
      if (filterMode === 'pending') {
        filtered = all.filter((w) => w.validationStatus === 'pending');
      } else if (filterMode === 'single_freq') {
        filtered = all.filter((w) => w.frequency === 1);
      } else if (filterMode === 'long_words') {
        filtered = all.filter((w) => w.length >= 8);
      } else if (filterMode === 'with_zwnj') {
        filtered = all.filter((w) => w.word.includes('\u200C'));
      }
      setWords(filtered.slice(0, 100)); // Show top 100 items in validation queue
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWords();
  }, [filterMode]);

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
    if (words.length === 0) return;
    const wordList = words.map((w) => w.word);
    await onBulkUpdateStatus(wordList, 'approved');
    loadWords();
  };

  return (
    <div className="space-y-6">
      {/* Header and Explanation */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-emerald-400" />
              <span>مرکز ارزیابی و اعتبارسنجی واژگان (Validation Studio)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              هر کلمه استخراج‌شده از متون بزرگ الزاماً یک واژه معتبر فرهنگ لغت نیست. در این بخش می‌توانید کلمات مشکوک یا نیازمند بررسی را ارزیابی کرده و وضعیت آن‌ها را به تأییدشده یا رد شده تغییر دهید.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleApproveAllVisible}
              disabled={words.length === 0}
              className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-emerald-950 font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>تأیید همه کلمات این فهرست</span>
            </button>
          </div>
        </div>

        {/* Status Counters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 text-xs">
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-amber-400 font-semibold">در انتظار بررسی</div>
              <div className="text-[11px] text-slate-400">نیازمند بازبینی انسانی یا لغت‌نامه</div>
            </div>
            <div className="text-xl font-bold font-mono text-amber-300">
              {stats.pending.toLocaleString('fa-IR')}
            </div>
          </div>

          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-emerald-400 font-semibold">تأییدشده قطعی</div>
              <div className="text-[11px] text-slate-400">واژگان معتبر بازی وردچین</div>
            </div>
            <div className="text-xl font-bold font-mono text-emerald-300">
              {stats.approved.toLocaleString('fa-IR')}
            </div>
          </div>

          <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-between">
            <div>
              <div className="text-rose-400 font-semibold">رد شده / نامعتبر</div>
              <div className="text-[11px] text-slate-400">خطاهای تایپی و کلمات نامفهوم</div>
            </div>
            <div className="text-xl font-bold font-mono text-rose-300">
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
            <span>فهرست واژگان برای بررسی سریع (۱۰۰ مورد اول):</span>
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
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1 font-mono">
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

      {/* Architecture note for future Dehkhoda / Moeen integration */}
      <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800/80 text-xs text-slate-400 flex items-start gap-3">
        <HelpCircle className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-semibold text-slate-200">
            طراحی ماژولار و توسعه‌پذیر برای اعتبارسنجی خودکار در نسخه‌های بعدی
          </div>
          <p className="leading-relaxed">
            معماری پایگاه داده Wordchin به‌گونه‌ای طراحی شده است که فیلد{' '}
            <code className="text-emerald-400 font-mono">validationStatus</code> از متدهای تطبیق با
            دیکشنری‌های دهخدا، معین و واژگان مصوب فرهنگستان پشتیبانی می‌کند تا در فاز توسعه بعدی،
            اعتبارسنجی به‌صورت خودکار با اتصال به سرویس واژه‌نامه محلی تکمیل گردد.
          </p>
        </div>
      </div>
    </div>
  );
};
