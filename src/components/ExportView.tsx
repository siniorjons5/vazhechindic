import React, { useState } from 'react';
import {
  Download,
  FileCode,
  FileSpreadsheet,
  FileText,
  Database,
  Upload,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { dbService } from '../services/db';
import { ExtractionConfig, WordchinExportFormat, WordEntry } from '../types';

interface ExportViewProps {
  config: ExtractionConfig;
  onDataReset: () => void;
}

export const ExportView: React.FC<ExportViewProps> = ({ config, onDataReset }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 1. TXT Export: wordchin_words.txt (each word on a new line)
  const handleExportTXT = async () => {
    try {
      setIsExporting(true);
      const words = await dbService.getAllWords();
      const content = words.map((w) => w.word).join('\n');
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      triggerDownload(blob, 'wordchin_words.txt');
      setExportSuccess('فایل wordchin_words.txt با موفقیت دانلود شد.');
    } finally {
      setIsExporting(false);
    }
  };

  // 2. JSON Export: wordchin_words.json (exact structure as requested in Section 10)
  const handleExportJSON = async () => {
    try {
      setIsExporting(true);
      const words = await dbService.getAllWords();
      const output: WordchinExportFormat = {
        metadata: {
          source: 'Wordchin Dictionary Builder',
          version: 1,
          language: 'fa',
          minimumWordLength: config.minimumWordLength || 3,
          generatedAt: new Date().toISOString(),
          totalUniqueWords: words.length,
        },
        words: words.map((w) => ({
          word: w.word,
          normalized: w.normalized,
          length: w.length,
          frequency: w.frequency,
          validationStatus: w.validationStatus,
        })),
      };

      const jsonStr = JSON.stringify(output, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      triggerDownload(blob, 'wordchin_words.json');
      setExportSuccess('فایل wordchin_words.json با ساختار رسمی ذخیره شد.');
    } finally {
      setIsExporting(false);
    }
  };

  // 3. CSV Export: wordchin_words.csv (word, length, frequency)
  const handleExportCSV = async () => {
    try {
      setIsExporting(true);
      const words = await dbService.getAllWords();
      // Add UTF-8 BOM (\uFEFF) so Excel opens Persian text with proper encoding
      const header = '\uFEFFواژه,تعداد حروف,فراوانی,وضعیت اعتبارسنجی\n';
      const rows = words
        .map(
          (w) =>
            `"${w.word.replace(/"/g, '""')}",${w.length},${w.frequency},"${w.validationStatus}"`
        )
        .join('\n');
      const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
      triggerDownload(blob, 'wordchin_words.csv');
      setExportSuccess('فایل wordchin_words.csv با موفقیت دانلود شد.');
    } finally {
      setIsExporting(false);
    }
  };

  // 4. Standalone Offline HTML Exporter
  const handleDownloadStandaloneHTML = async () => {
    try {
      setIsExporting(true);
      const words = await dbService.getAllWords();
      const preloadedData = JSON.stringify(words.slice(0, 1000));

      const standaloneContent = `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Wordchin Dictionary Builder - نسخه مستقل آفلاین</title>
<style>
  body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #0B0F19; color: #E2E8F0; margin: 0; padding: 20px; }
  .container { max-width: 1100px; margin: 0 auto; }
  .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #1E293B; padding-bottom: 16px; margin-bottom: 24px; }
  .badge { background: #064E3B; color: #34D399; padding: 4px 10px; border-radius: 6px; font-size: 12px; }
  .card { background: #111827; border: 1px solid #1F2937; border-radius: 12px; padding: 20px; margin-bottom: 20px; }
  input, button, select, textarea { background: #0E1524; color: #fff; border: 1px solid #374151; padding: 10px 14px; border-radius: 8px; font-size: 14px; }
  button { cursor: pointer; background: #10B981; color: #022C22; font-weight: bold; border: none; }
  button:hover { background: #34D399; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; text-align: right; }
  th, td { padding: 10px 14px; border-bottom: 1px solid #1E293B; }
  th { color: #94A3B8; font-size: 12px; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <div>
      <h1 style="margin:0; font-size:22px;">Wordchin Dictionary Builder (نسخه مستقل آفلاین)</h1>
      <p style="margin:4px 0 0; color:#94A3B8; font-size:13px;">استخراج کلمات فارسی و تولید بانک واژگان بدون نیاز به هیچ نرم‌افزار یا اینترنت</p>
    </div>
    <span class="badge">۱۰۰٪ آفلاین</span>
  </div>

  <div class="card">
    <h3 style="margin-top:0;">ورود فایل یا متن مستقیم:</h3>
    <input type="file" id="fileInput" multiple style="margin-bottom:10px;">
    <textarea id="textInput" rows="4" style="width:100%; box-sizing:border-box; margin-bottom:10px;" placeholder="یا متن فارسی خود را در اینجا Paste کنید..."></textarea>
    <button onclick="processInput()">شروع استخراج کلمات</button>
    <span id="status" style="margin-right:15px; font-size:13px; color:#10B981;"></span>
  </div>

  <div class="card">
    <div style="display:flex; justify-content:space-between; align-items:center;">
      <h3 style="margin:0;">بانک واژگان استخراج‌شده:</h3>
      <div>
        <button onclick="exportTXT()" style="background:#1E293B; color:#E2E8F0; margin-left:6px;">دانلود TXT</button>
        <button onclick="exportJSON()" style="background:#1E293B; color:#E2E8F0;">دانلود JSON</button>
      </div>
    </div>
    <table id="wordTable">
      <thead><tr><th>شماره</th><th>واژه</th><th>تعداد حروف</th><th>فراوانی</th></tr></thead>
      <tbody id="tableBody"></tbody>
    </table>
  </div>
</div>
<script>
  let dictionary = new Map();
  const preloaded = ${preloadedData};
  if (Array.isArray(preloaded)) {
    preloaded.forEach(w => dictionary.set(w.word, w.frequency));
    renderTable();
  }

  function normalize(t) {
    return t.replace(/[\\u064B-\\u065F\\u0670\\u0640]/g, '')
      .replace(/[\\u064A\\u0649]/g, 'ی')
      .replace(/[\\u0643\\u06AA]/g, 'ک')
      .replace(/[\\u06C0\\u0629]/g, 'ه')
      .replace(/[\\u0623\\u0625\\u0671]/g, 'ا')
      .replace(/[0-9\\u06F0-\\u06F9\\u0660-\\u0669]/g, ' ');
  }

  function countLetters(w) {
    const m = w.match(/[آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیئء]/g);
    return m ? m.length : 0;
  }

  function processText(text) {
    const norm = normalize(text);
    const tokens = norm.split(/[\\s\\r\\n\\t,،.؛;:!؟?«»"'/\\\\|()[\\]{}<>_\\-—–+*&%$#@^~\`=]+/);
    tokens.forEach(tok => {
      const cleaned = tok.replace(/^[\\s\\u200C]+/, '').replace(/[\\s\\u200C]+$/, '');
      if (/^[آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهیئء\\u200C]+$/.test(cleaned) && countLetters(cleaned) >= 3) {
        dictionary.set(cleaned, (dictionary.get(cleaned) || 0) + 1);
      }
    });
    renderTable();
    document.getElementById('status').innerText = 'استخراج به پایان رسید. تعداد واژگان: ' + dictionary.size;
  }

  function processInput() {
    const files = document.getElementById('fileInput').files;
    const directText = document.getElementById('textInput').value;
    if (files.length > 0) {
      Array.from(files).forEach(f => {
        const reader = new FileReader();
        reader.onload = e => processText(e.target.result);
        reader.readAsText(f);
      });
    } else if (directText) {
      processText(directText);
    }
  }

  function renderTable() {
    const sorted = Array.from(dictionary.entries()).sort((a,b) => b[1] - a[1]);
    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = sorted.slice(0, 100).map(([w, freq], i) =>
      '<tr><td>' + (i+1) + '</td><td><b>' + w + '</b></td><td>' + countLetters(w) + '</td><td>' + freq + '</td></tr>'
    ).join('');
  }

  function exportTXT() {
    const txt = Array.from(dictionary.keys()).join('\\n');
    const blob = new Blob([txt], {type: 'text/plain;charset=utf-8'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'wordchin_words.txt'; a.click();
  }

  function exportJSON() {
    const json = JSON.stringify({
      metadata: { source: "Wordchin Dictionary Builder", version: 1, language: "fa", minimumWordLength: 3 },
      words: Array.from(dictionary.entries()).map(([word, freq]) => ({ word, length: countLetters(word), frequency: freq }))
    }, null, 2);
    const blob = new Blob([json], {type: 'application/json;charset=utf-8'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'wordchin_words.json'; a.click();
  }
</script>
</body>
</html>`;

      const blob = new Blob([standaloneContent], { type: 'text/html;charset=utf-8' });
      triggerDownload(blob, 'wordchin_standalone.html');
      setExportSuccess('نسخه مستقل آفلاین تک‌فایلی (index.html) با موفقیت دانلود شد.');
    } finally {
      setIsExporting(false);
    }
  };

  // 5. Restore from backup
  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.words && Array.isArray(parsed.words)) {
          const wordsMap = new Map<string, number>();
          parsed.words.forEach((item: { word: string; frequency?: number }) => {
            wordsMap.set(item.word, item.frequency || 1);
          });
          await dbService.upsertBatch(wordsMap, file.name);
          onDataReset();
          setExportSuccess(`بازیابی ${wordsMap.size.toLocaleString('fa-IR')} واژه با موفقیت انجام شد.`);
        }
      } catch {
        alert('فایل پشتیبان نامعتبر است.');
      }
    };
    reader.readAsText(file);
  };

  // 6. Clear database
  const handleClearAll = async () => {
    if (
      confirm(
        'هشدار: آیا مطمئن هستید که می‌خواهید تمام داده‌های ذخیره‌شده در پایگاه داده IndexedDB را پاک کنید؟ این عملیات غیرقابل بازگشت است.'
      )
    ) {
      await dbService.clearAll();
      onDataReset();
      setExportSuccess('پایگاه داده به طور کامل پاکسازی شد.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Download className="w-5 h-5 text-emerald-400" />
          <span>خروجی، ذخیره‌سازی و بازیابی اطلاعات (Export & Persistence)</span>
        </h2>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
          دریافت بانک واژگان در فرمت‌های استاندارد TXT، JSON ساختاریافته و CSV جهت اتصال مستقیم به بازی وردچین یا بایگانی محلی در مرورگر.
        </p>

        {exportSuccess && (
          <div className="mt-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{exportSuccess}</span>
          </div>
        )}
      </div>

      {/* 3 Main Export Formats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* TXT */}
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between hover:border-slate-700 transition-colors">
          <div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mb-3">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">فایل متنی TXT</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              هر واژه در یک خط مجزا بدون هیچ نشانه اضافی. مناسب برای مدل‌های زبانی، هوش مصنوعی و لیست‌های خام وردچین.
            </p>
            <div className="text-[11px] font-mono text-emerald-400 mb-4 bg-slate-900/80 p-2 rounded-lg border border-slate-800">
              نام فایل: wordchin_words.txt
            </div>
          </div>
          <button
            onClick={handleExportTXT}
            disabled={isExporting}
            className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-950 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>دانلود فایل TXT</span>
          </button>
        </div>

        {/* JSON */}
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between hover:border-slate-700 transition-colors">
          <div>
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center mb-3">
              <FileCode className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">فایل ساختاریافته JSON</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              فرمت استاندارد شامل فراداده (Metadata)، واژه، طول، وضعیت و بسامد تکرار طبق مشخصات فنی وردچین.
            </p>
            <div className="text-[11px] font-mono text-cyan-400 mb-4 bg-slate-900/80 p-2 rounded-lg border border-slate-800">
              نام فایل: wordchin_words.json
            </div>
          </div>
          <button
            onClick={handleExportJSON}
            disabled={isExporting}
            className="w-full py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-cyan-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-cyan-950 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>دانلود فایل JSON</span>
          </button>
        </div>

        {/* CSV */}
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between hover:border-slate-700 transition-colors">
          <div>
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center mb-3">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-white mb-1">فایل صفحه‌گسترده CSV</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-4">
              جدول داده‌های واژگانی با انکودینگ UTF-8 BOM جهت باز شدن صحیح در اکسل، گوگل شیت و سامانه‌های آماری.
            </p>
            <div className="text-[11px] font-mono text-blue-400 mb-4 bg-slate-900/80 p-2 rounded-lg border border-slate-800">
              نام فایل: wordchin_words.csv
            </div>
          </div>
          <button
            onClick={handleExportCSV}
            disabled={isExporting}
            className="w-full py-2.5 rounded-xl bg-blue-400 hover:bg-blue-300 text-blue-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-950 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>دانلود فایل CSV</span>
          </button>
        </div>
      </div>

      {/* Standalone HTML Single-file App Download */}
      <div className="bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-900 border border-emerald-500/40 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm mb-1">
            <Sparkles className="w-4 h-4" />
            <span>دریافت نسخه تک‌فایلی مستقل (Standalone index.html)</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
            یک فایل مستقل HTML بدون نیاز به اینترنت، سرور یا نصب هرگونه پیش‌نیاز. تنها با دوبار کلیک بر روی آن در هر کامپیوتر یا موبایلی اجرا می‌شود.
          </p>
        </div>
        <button
          onClick={handleDownloadStandaloneHTML}
          className="px-5 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-bold text-xs whitespace-nowrap shrink-0 shadow-lg shadow-emerald-950 transition-all flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          <span>دانلود فایل مستقل index.html</span>
        </button>
      </div>

      {/* Persistence & Backup / Restore */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-400" />
          <span>پشتیبان‌گیری و مدیریت پایگاه داده IndexedDB</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Restore backup */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between space-y-3">
            <div>
              <div className="text-xs font-bold text-slate-200 mb-1 flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-cyan-400" />
                <span>بازیابی پروژه از فایل پشتیبان</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                بارگذاری مجدد فایل JSON استخراج شده قبلی برای ادامه کار در روزهای آینده.
              </p>
            </div>
            <label className="cursor-pointer inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors text-center">
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              <span>انتخاب فایل پشتیبان JSON</span>
              <input type="file" accept=".json" onChange={handleRestoreBackup} className="hidden" />
            </label>
          </div>

          {/* Clear database */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col justify-between space-y-3">
            <div>
              <div className="text-xs font-bold text-rose-300 mb-1 flex items-center gap-1.5">
                <Trash2 className="w-4 h-4 text-rose-400" />
                <span>پاکسازی کامل پایگاه داده</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                حذف تمام واژگان و سوابق فایل‌های پردازش شده در حافظه مرورگر.
              </p>
            </div>
            <button
              onClick={handleClearAll}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold border border-rose-500/30 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>پاکسازی کامل دیتابیس</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
