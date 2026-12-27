import React, { useState, useEffect, useCallback } from 'react';
import {
  Puzzle,
  Sparkles,
  Download,
  Sliders,
  Trash2,
  RefreshCw,
  Search,
  CheckSquare,
  Square,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { WordEntry } from '../types';
import { dbService } from '../services/db';

const SUPPORTED_LENGTHS = [3, 4, 5, 6, 7, 8];
const PAGE_SIZE = 120;

interface WordchinCompatibilityViewProps {
  onDataChanged?: () => Promise<void>;
}

export const WordchinCompatibilityView: React.FC<WordchinCompatibilityViewProps> = ({
  onDataChanged,
}) => {
  const [targetLength, setTargetLength] = useState<number>(4);
  const [minFreq, setMinFreq] = useState<number>(1);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [words, setWords] = useState<WordEntry[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [lengthCounts, setLengthCounts] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activePreviewWord, setActivePreviewWord] = useState<string | null>(null);
  const [selectedWords, setSelectedWords] = useState<Set<string>>(new Set());

  const loadCounts = useCallback(async () => {
    const counts = await dbService.getLengthCounts(SUPPORTED_LENGTHS);
    setLengthCounts(counts);
  }, []);

  const fetchWords = useCallback(async () => {
    setLoading(true);
    try {
      const [pageData] = await Promise.all([
        dbService.getWordsByLengthPage(targetLength, minFreq, searchTerm, page, PAGE_SIZE),
        loadCounts(),
      ]);
      setWords(pageData.words);
      setTotalCount(pageData.totalCount);
      setActivePreviewWord((prev) => {
        if (prev && pageData.words.some((w) => w.word === prev)) return prev;
        return pageData.words.length > 0 ? pageData.words[0].word : null;
      });
    } finally {
      setLoading(false);
    }
  }, [targetLength, minFreq, searchTerm, page, loadCounts]);

  useEffect(() => {
    fetchWords();
  }, [fetchWords]);

  const handleSelectLength = (len: number) => {
    setTargetLength(len);
    setPage(1);
    setSelectedWords(new Set());
  };

  const handleRefresh = async () => {
    setSelectedWords(new Set());
    await fetchWords();
    if (onDataChanged) await onDataChanged();
  };

  const toggleSelectWord = (word: string) => {
    setSelectedWords((prev) => {
      const next = new Set(prev);
      if (next.has(word)) next.delete(word);
      else next.add(word);
      return next;
    });
  };

  const isAllPageSelected = words.length > 0 && words.every((w) => selectedWords.has(w.word));

  const toggleSelectAllPage = () => {
    setSelectedWords((prev) => {
      const next = new Set(prev);
      if (isAllPageSelected) {
        words.forEach((w) => next.delete(w.word));
      } else {
        words.forEach((w) => next.add(w.word));
      }
      return next;
    });
  };

  const handleDeleteSelected = async () => {
    if (selectedWords.size === 0 || deleting) return;
    if (
      !confirm(
        `آیا از حذف ${selectedWords.size.toLocaleString('fa-IR')} واژه انتخاب‌شده از پایگاه داده اطمینان دارید؟`
      )
    ) {
      return;
    }

    setDeleting(true);
    try {
      await dbService.bulkDelete(Array.from(selectedWords));
      setSelectedWords(new Set());
      await fetchWords();
      if (onDataChanged) await onDataChanged();
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteSingle = async (word: string) => {
    if (deleting) return;
    if (!confirm(`آیا از حذف واژه «${word}» اطمینان دارید؟`)) return;
    setDeleting(true);
    try {
      await dbService.deleteWord(word);
      setSelectedWords((prev) => {
        const next = new Set(prev);
        next.delete(word);
        return next;
      });
      await fetchWords();
      if (onDataChanged) await onDataChanged();
    } finally {
      setDeleting(false);
    }
  };

  const handleExportWordchinPack = async () => {
    if (totalCount === 0 || exporting) return;
    setExporting(true);
    try {
      const allForLength = await dbService.getAllWordsByLength(targetLength, minFreq);
      if (allForLength.length === 0) return;
      const content = allForLength.map((w) => w.word).join('\n');
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wordchin_level_${targetLength}_letters.txt`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Puzzle className="w-5 h-5 text-emerald-400" />
              <span>سازگاری و ساخت مراحل بازی وردچین</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              جداسازی سریع، انتخاب با چک‌باکس، حذف دستی/گروهی و خروجی واژگان ۳، ۴، ۵، ۶، ۷ و ۸ حرفی برای مراحل بازی وردچین.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              onClick={handleRefresh}
              disabled={loading || deleting}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 border border-slate-700 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="بازخوانی همه واژگان ۳ تا ۸ حرفی از پایگاه داده"
            >
              <RefreshCw className={`w-4 h-4 text-emerald-400 ${loading ? 'animate-spin' : ''}`} />
              <span>تازه‌سازی (بازخوانی)</span>
            </button>

            <button
              onClick={handleExportWordchinPack}
              disabled={totalCount === 0 || exporting}
              className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-emerald-950 font-bold text-xs flex items-center gap-2 shadow-md shadow-emerald-950 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>
                {exporting
                  ? 'در حال آماده‌سازی...'
                  : `خروجی بسته کلمات ${targetLength} حرفی`}
              </span>
            </button>
          </div>
        </div>

        {/* Length Tabs (3..8) + Filters */}
        <div className="pt-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-slate-300">طول واژه:</span>
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 flex-wrap">
              {SUPPORTED_LENGTHS.map((len) => {
                const count = lengthCounts[len];
                return (
                  <button
                    key={len}
                    onClick={() => handleSelectLength(len)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                      targetLength === len
                        ? 'bg-emerald-400 text-emerald-950 shadow'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span>{len} حرفی</span>
                    {count !== undefined && (
                      <span
                        className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded ${
                          targetLength === len
                            ? 'bg-emerald-950/20 text-emerald-950'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {count.toLocaleString('fa-IR')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap text-xs">
            <div className="relative">
              <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                  setSelectedWords(new Set());
                }}
                placeholder={`جستجو در ${targetLength} حرفی‌ها...`}
                className="bg-slate-900 border border-slate-700 rounded-lg pr-8 pl-3 py-1.5 text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500 w-44"
              />
            </div>

            <div className="flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-400 whitespace-nowrap">حداقل بسامد:</span>
              <select
                value={minFreq}
                onChange={(e) => {
                  setMinFreq(parseInt(e.target.value));
                  setPage(1);
                  setSelectedWords(new Set());
                }}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="1">حداقل ۱ بار (همه)</option>
                <option value="2">حداقل ۲ بار</option>
                <option value="5">حداقل ۵ بار</option>
                <option value="10">حداقل ۱۰ بار</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Tile Preview & Words List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Game Simulator / Tile Preview (4 cols) */}
        <div className="lg:col-span-4 bg-[#111827] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-slate-800 mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>شبیه‌ساز کاشی‌های بازی وردچین</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                نمایش قرارگیری حروف واژه در خانه‌های جدول بازی
              </p>
            </div>

            {activePreviewWord ? (
              <div className="py-6 flex flex-col items-center justify-center space-y-5">
                <div className="text-xs text-slate-400">کاشی‌های متناظر در وردچین:</div>
                <div className="flex items-center justify-center gap-1.5 flex-wrap" dir="rtl">
                  {Array.from(activePreviewWord.replace(/\u200C/g, '')).map((char, i) => (
                    <div
                      key={i}
                      className="w-10 h-12 rounded-xl bg-gradient-to-b from-slate-700 to-slate-900 border-2 border-emerald-400/60 shadow-xl shadow-emerald-950/40 flex items-center justify-center text-lg font-black text-white font-sans select-none"
                    >
                      {char}
                    </div>
                  ))}
                </div>

                <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 text-center text-xs space-y-1 w-full">
                  <div className="font-bold text-emerald-400 text-sm">{activePreviewWord}</div>
                  <div className="text-slate-400 tabular-nums text-[11px]">
                    {targetLength} حرف فارسی · آماده برای جدول رمز کلمات
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                واژه‌ای برای نمایش کاشی‌ها انتخاب نشده است.
              </div>
            )}
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300">
            تعداد واژگان آماده برای این مرحله:{' '}
            <span className="font-bold tabular-nums text-emerald-200">
              {totalCount.toLocaleString('fa-IR')}
            </span>{' '}
            واژه
          </div>
        </div>

        {/* Available Words Grid with Checkboxes & Delete (8 cols) */}
        <div className="lg:col-span-8 bg-[#111827] border border-slate-800 rounded-2xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800 mb-4">
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="text-sm font-bold text-white">
                کلمات {targetLength} حرفی ({totalCount.toLocaleString('fa-IR')} واژه)
              </h3>
              {words.length > 0 && (
                <button
                  onClick={toggleSelectAllPage}
                  className="text-xs text-slate-300 hover:text-white flex items-center gap-1.5 bg-slate-800/80 hover:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700 transition-colors"
                >
                  {isAllPageSelected ? (
                    <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Square className="w-3.5 h-3.5" />
                  )}
                  <span>{isAllPageSelected ? 'لغو انتخاب صفحه' : 'انتخاب همه صفحه'}</span>
                </button>
              )}
            </div>

            {selectedWords.size > 0 && (
              <button
                onClick={handleDeleteSelected}
                disabled={deleting}
                className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {deleting
                    ? 'در حال حذف...'
                    : `حذف انتخاب‌شده‌ها (${selectedWords.size.toLocaleString('fa-IR')})`}
                </span>
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">در حال بارگذاری...</div>
          ) : words.length === 0 ? (
            <div className="py-10 text-center space-y-2 text-xs text-slate-400">
              <div className="font-bold text-slate-200 text-sm">
                واژه‌ای با طول {targetLength} حرف یافت نشد.
              </div>
              {targetLength === 3 && (
                <p className="max-w-md mx-auto leading-relaxed">
                  اگر فایل خود را قبلاً با حداقل طول ۴ حرف وارد کرده‌اید، حداقل طول در تنظیمات روی{' '}
                  <span className="text-emerald-400 font-bold">۳ حرف</span> تنظیم شد؛ کافی است فایل اصلی را یک بار دیگر از پیشخوان اضافه کنید تا واژگان ۳ حرفی هم ذخیره شوند.
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="max-h-[420px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 pl-1">
                {words.map((item) => {
                  const isPreviewed = activePreviewWord === item.word;
                  const isChecked = selectedWords.has(item.word);
                  return (
                    <div
                      key={item.word}
                      className={`p-2 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 ${
                        isChecked
                          ? 'bg-rose-500/10 border-rose-500/40 text-rose-100'
                          : isPreviewed
                            ? 'bg-emerald-500/10 border-emerald-500/60 text-emerald-200'
                            : 'bg-slate-900/60 border-slate-800 text-slate-200 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectWord(item.word)}
                          className="w-4 h-4 rounded accent-rose-500 cursor-pointer shrink-0"
                          aria-label={`انتخاب ${item.word}`}
                        />
                        <button
                          type="button"
                          onClick={() => setActivePreviewWord(item.word)}
                          className="text-right font-bold truncate flex-1 hover:text-emerald-300 transition-colors"
                          title="نمایش در شبیه‌ساز کاشی"
                        >
                          {item.word}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] tabular-nums text-slate-400">
                          {item.frequency.toLocaleString('fa-IR')}×
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteSingle(item.word)}
                          className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="حذف این واژه"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span className="tabular-nums">
                  صفحه {page.toLocaleString('fa-IR')} از {totalPages.toLocaleString('fa-IR')}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="px-2.5 py-1 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                    <span>قبلی</span>
                  </button>
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="px-2.5 py-1 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-40 flex items-center gap-1"
                  >
                    <span>بعدی</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
