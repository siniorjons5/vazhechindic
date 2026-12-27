import React, { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, Hash, Layers, PieChart } from 'lucide-react';
import { WordEntry } from '../types';
import { dbService } from '../services/db';

export const FrequencyAnalysisView: React.FC = () => {
  const [topWords, setTopWords] = useState<WordEntry[]>([]);
  const [lengthDistribution, setLengthDistribution] = useState<Record<number, number>>({});
  const [tierStats, setTierStats] = useState({
    veryHigh: 0, // >= 50
    high: 0, // 10-49
    medium: 0, // 3-9
    low: 0, // 1-2
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      setLoading(true);
      try {
        const words = await dbService.getAllWords();
        const top20 = words.slice(0, 20);
        setTopWords(top20);

        // Length distribution
        const lengths: Record<number, number> = {};
        let vHigh = 0;
        let high = 0;
        let med = 0;
        let low = 0;

        words.forEach((w) => {
          const l = w.length;
          lengths[l] = (lengths[l] || 0) + 1;

          if (w.frequency >= 50) vHigh++;
          else if (w.frequency >= 10) high++;
          else if (w.frequency >= 3) med++;
          else low++;
        });

        setLengthDistribution(lengths);
        setTierStats({ veryHigh: vHigh, high, medium: med, low });
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  const maxFreq = topWords.length > 0 ? topWords[0].frequency : 1;
  const totalAnalyzed = Object.values(lengthDistribution).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-xs font-semibold text-emerald-400">فوق‌العاده پرتکرار (۵۰+)</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {tierStats.veryHigh.toLocaleString('fa-IR')}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">واژگان هسته‌ای و بنیادین متون</p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-xs font-semibold text-cyan-400">بسامد بالا (۱۰ تا ۴۹)</span>
            <Hash className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {tierStats.high.toLocaleString('fa-IR')}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">واژگان بسیار مناسب برای وردچین</p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-xs font-semibold text-blue-400">بسامد متوسط (۳ تا ۹)</span>
            <Layers className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {tierStats.medium.toLocaleString('fa-IR')}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">کلمات متداول متون</p>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-xs font-semibold text-amber-400">کم‌تکرار (۱ تا ۲)</span>
            <PieChart className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-white font-mono">
            {tierStats.low.toLocaleString('fa-IR')}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">واژگان تخصصی یا خطاهای احتمالی</p>
        </div>
      </div>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top 20 Most Frequent Words (7 cols) */}
        <div className="lg:col-span-7 bg-[#111827] border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <span>۲۰ واژه برتر فارسی بر پایه بیشترین بسامد</span>
            </h2>
            <span className="text-xs text-slate-400 font-mono">
              کل بانک: {totalAnalyzed.toLocaleString('fa-IR')} واژه
            </span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">در حال محاسبه بسامد...</div>
          ) : topWords.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              داده‌ای برای تحلیل وجود ندارد.
            </div>
          ) : (
            <div className="space-y-2.5">
              {topWords.map((item, idx) => {
                const percent = Math.max(8, Math.round((item.frequency / maxFreq) * 100));
                return (
                  <div key={item.word} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-100 flex items-center gap-2">
                        <span className="text-[10px] font-mono text-slate-400 w-5">#{idx + 1}</span>
                        <span>{item.word}</span>
                        <span className="text-[10px] font-mono text-slate-400 px-1 rounded bg-slate-800">
                          {item.length} حرف
                        </span>
                      </span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {item.frequency.toLocaleString('fa-IR')} بار
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Word Length Distribution (5 cols) */}
        <div className="lg:col-span-5 bg-[#111827] border border-slate-800 rounded-2xl p-5">
          <div className="pb-3 border-b border-slate-800 mb-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>توزیع طول واژگان (تعداد حروف)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              مناسب برای چینش مراحل بازی فکری وردچین
            </p>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">در حال محاسبه طول‌ها...</div>
          ) : (
            <div className="space-y-3">
              {[3, 4, 5, 6, 7, 8, 9, 10].map((len) => {
                const count = lengthDistribution[len] || 0;
                const percent = totalAnalyzed > 0 ? Math.round((count / totalAnalyzed) * 100) : 0;

                return (
                  <div key={len} className="p-3 bg-slate-900/60 rounded-xl border border-slate-800/80">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <div className="font-bold text-slate-200 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-md bg-cyan-500/10 text-cyan-400 font-mono flex items-center justify-center text-xs">
                          {len}
                        </span>
                        <span>کلمات {len} حرفی</span>
                      </div>
                      <div className="font-mono text-slate-300 text-xs">
                        <span className="font-bold text-cyan-400">
                          {count.toLocaleString('fa-IR')}
                        </span>
                        <span className="text-slate-400 text-[11px] mr-1">({percent}٪)</span>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-cyan-400 rounded-full transition-all"
                        style={{ width: `${Math.max(4, percent)}%` }}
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
  );
};
