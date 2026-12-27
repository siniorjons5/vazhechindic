import React, { useState, useEffect } from 'react';
import { Puzzle, Sparkles, Download, CheckCircle2, Sliders } from 'lucide-react';
import { WordEntry } from '../types';
import { dbService } from '../services/db';

export const WordchinCompatibilityView: React.FC = () => {
  const [targetLength, setTargetLength] = useState<number>(4);
  const [minFreq, setMinFreq] = useState<number>(2);
  const [words, setWords] = useState<WordEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [activePreviewWord, setActivePreviewWord] = useState<string | null>(null);

  const fetchWords = async () => {
    setLoading(true);
    try {
      const all = await dbService.getAllWords();
      const filtered = all.filter(
        (w) => w.length === targetLength && w.frequency >= minFreq && w.validationStatus !== 'rejected'
      );
      setWords(filtered);
      if (filtered.length > 0) {
        setActivePreviewWord(filtered[0].word);
      } else {
        setActivePreviewWord(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWords();
  }, [targetLength, minFreq]);

  const handleExportWordchinPack = () => {
    if (words.length === 0) return;
    const content = words.map((w) => w.word).join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordchin_level_${targetLength}_letters.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Puzzle className="w-5 h-5 text-emerald-400" />
              <span>سازگاری و ساخت مراحل بازی وردچین (Wordchin Stages)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              طراحی و جداسازی واژگان استاندارد برای مراحل ۴، ۵، ۶ و ۷ حرفی بازی کلمات وردچین، با قابلیت شبیه‌سازی کاشی‌های حروف.
            </p>
          </div>

          <button
            onClick={handleExportWordchinPack}
            disabled={words.length === 0}
            className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-emerald-950 font-bold text-xs flex items-center gap-2 shadow-md shadow-emerald-950 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>خروجی بسته کلمات {targetLength} حرفی وردچین</span>
          </button>
        </div>

        {/* Filter Controls */}
        <div className="pt-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-300">مرحله طول واژه:</span>
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
              {[4, 5, 6, 7].map((len) => (
                <button
                  key={len}
                  onClick={() => setTargetLength(len)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    targetLength === len
                      ? 'bg-emerald-400 text-emerald-950 shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {len} حرفی
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Sliders className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-slate-400">حداقل بسامد آشنایی کاربر:</span>
            <select
              value={minFreq}
              onChange={(e) => setMinFreq(parseInt(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="1">حداقل ۱ بار (همه)</option>
              <option value="2">حداقل ۲ بار (کلمات شناخته‌شده‌تر)</option>
              <option value="5">حداقل ۵ بار (کلمات متداول)</option>
              <option value="10">حداقل ۱۰ بار (کلمات بسیار محبوب)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Interactive Tile Preview & Words List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Game Simulator / Tile Preview (5 cols) */}
        <div className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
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
              <div className="py-8 flex flex-col items-center justify-center space-y-6">
                <div className="text-xs text-slate-400">کاشی‌های متناظر در وردچین:</div>
                {/* Persian Letter Tiles */}
                <div className="flex items-center justify-center gap-2 flex-wrap" dir="rtl">
                  {Array.from(activePreviewWord.replace(/\u200C/g, '')).map((char, i) => (
                    <div
                      key={i}
                      className="w-12 h-14 rounded-xl bg-gradient-to-b from-slate-700 to-slate-900 border-2 border-emerald-400/60 shadow-xl shadow-emerald-950/40 flex items-center justify-center text-xl font-black text-white font-sans select-none"
                    >
                      {char}
                    </div>
                  ))}
                </div>

                <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 text-center text-xs space-y-1">
                  <div className="font-bold text-emerald-400 text-sm">{activePreviewWord}</div>
                  <div className="text-slate-400 font-mono text-[11px]">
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
            <span className="font-bold font-mono text-emerald-200">
              {words.length.toLocaleString('fa-IR')}
            </span>{' '}
            واژه
          </div>
        </div>

        {/* Available Words Grid (7 cols) */}
        <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
            <h3 className="text-sm font-bold text-white">
              کلمات مناسب مرحله {targetLength} حرفی ({words.length.toLocaleString('fa-IR')} واژه)
            </h3>
            <span className="text-xs text-slate-400">برای مشاهده کاشی‌ها کلیک کنید</span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">در حال جستجو...</div>
          ) : words.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              واژه‌ای با این مشخصات یافت نشد. می‌توانید از بخش ورود منابع، متون بیشتری اضافه کنید.
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2 pr-1">
              {words.map((item) => {
                const isSelected = activePreviewWord === item.word;
                return (
                  <button
                    key={item.word}
                    onClick={() => setActivePreviewWord(item.word)}
                    className={`p-2.5 rounded-xl border text-right text-xs transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-emerald-500/10 border-emerald-500/60 text-emerald-200 ring-1 ring-emerald-500/30'
                        : 'bg-slate-900/60 border-slate-800 text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <span className="font-bold truncate">{item.word}</span>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0 mr-1">
                      {item.frequency}×
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
