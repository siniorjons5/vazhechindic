import React from 'react';
import { Settings, Sliders, Check, RotateCcw } from 'lucide-react';
import { ExtractionConfig } from '../types';
import { DEFAULT_EXTRACTION_CONFIG } from '../utils/persianNormalizer';

interface SettingsViewProps {
  config: ExtractionConfig;
  onUpdateConfig: (newConfig: ExtractionConfig) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ config, onUpdateConfig }) => {
  const handleChange = <K extends keyof ExtractionConfig>(key: K, value: ExtractionConfig[K]) => {
    onUpdateConfig({
      ...config,
      [key]: value,
    });
  };

  const handleResetDefaults = () => {
    onUpdateConfig(DEFAULT_EXTRACTION_CONFIG);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-emerald-400" />
            <span>تنظیمات پیشرفته موتور استخراج و نرمال‌سازی واژگان</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            پیکربندی دقیق قوانین پالایش حروف، حذف اعراب، نیم‌فاصله و تنظیم اندازه قطعات پردازش فایل‌های حجیم
          </p>
        </div>
        <button
          onClick={handleResetDefaults}
          className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>بازنشانی به پیش‌فرض</span>
        </button>
      </div>

      {/* Length Rules */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2 pb-3 border-b border-slate-800">
          <Sliders className="w-4 h-4 text-emerald-400" />
          <span>محدودیت طول واژه (بر پایه حروف فارسی)</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-1">
              حداقل تعداد حروف مجاز (پیش‌فرض وردچین: ۳ حرف):
            </label>
            <input
              type="number"
              min={2}
              max={10}
              value={config.minimumWordLength}
              onChange={(e) => handleChange('minimumWordLength', Math.max(2, parseInt(e.target.value) || 3))}
              className="w-full bg-[#0E1524] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              کلمات ۱ و ۲ حرفی (مثل «من»، «تو») حذف شده و واژگان ۳ حرفی تا بلند (مثل «یکی»، «کتاب»، «زندگی»، «دانشگاه‌ها») نگهداری می‌شوند.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-200 mb-1">
              حداکثر تعداد حروف مجاز (اختیاری):
            </label>
            <input
              type="number"
              min={0}
              max={25}
              value={config.maximumWordLength || 0}
              onChange={(e) => handleChange('maximumWordLength', parseInt(e.target.value) || 0)}
              className="w-full bg-[#0E1524] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              مقدار صفر یعنی بدون سقف طول. برای بازی‌های خاص می‌توانید روی ۷ یا ۸ حرف محدود کنید.
            </p>
          </div>
        </div>
      </div>

      {/* Normalization & Persian Character Rules */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-white pb-3 border-b border-slate-800">
          قوانین پالایش و یکسان‌سازی نویسه‌ها
        </h3>

        <div className="space-y-3">
          {/* Normalize Arabic to Persian */}
          <label className="flex items-start gap-3 p-3 bg-slate-900/60 rounded-xl border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
            <input
              type="checkbox"
              checked={config.normalizeArabicLetters}
              onChange={(e) => handleChange('normalizeArabicLetters', e.target.checked)}
              className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500 mt-0.5 accent-emerald-500"
            />
            <div>
              <div className="text-xs font-bold text-slate-200">
                تبدیل نویسه‌های عربی به فارسی (ي ➔ ی | ك ➔ ک | ۀ و ة ➔ ه | أ و إ ➔ ا)
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                یکسان‌سازی کلماتی که با صفحه‌کلیدهای عربی یا متون قدیمی تایپ شده‌اند تا با نسخه فارسی ادغام شوند.
              </p>
            </div>
          </label>

          {/* Remove Diacritics */}
          <label className="flex items-start gap-3 p-3 bg-slate-900/60 rounded-xl border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
            <input
              type="checkbox"
              checked={config.removeDiacritics}
              onChange={(e) => handleChange('removeDiacritics', e.target.checked)}
              className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500 mt-0.5 accent-emerald-500"
            />
            <div>
              <div className="text-xs font-bold text-slate-200">
                حذف اعراب، تنوین‌ها، تشدید، سکون و کشیدگی (تطویل)
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                حذف نشانه‌های آوایی (مانند کِتابٌ ➔ کتاب) و خطوط کشیدگی کلمات (کــــتاب ➔ کتاب).
              </p>
            </div>
          </label>

          {/* Remove Numbers */}
          <label className="flex items-start gap-3 p-3 bg-slate-900/60 rounded-xl border border-slate-800 cursor-pointer hover:border-slate-700 transition-colors">
            <input
              type="checkbox"
              checked={config.removeNumbers}
              onChange={(e) => handleChange('removeNumbers', e.target.checked)}
              className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500 mt-0.5 accent-emerald-500"
            />
            <div>
              <div className="text-xs font-bold text-slate-200">
                حذف اعداد (فارسی ۰-۹، عربی ٠-٩، انگلیسی 0-9)
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                جلوگیری از اتصال اعداد متون به کلمات و حذف ارقام مجزا.
              </p>
            </div>
          </label>

          {/* Auto Approve On Import */}
          <label className="flex items-start gap-3 p-3 bg-emerald-500/5 rounded-xl border border-emerald-500/20 cursor-pointer hover:border-emerald-500/40 transition-colors">
            <input
              type="checkbox"
              checked={Boolean(config.autoApproveOnImport)}
              onChange={(e) => handleChange('autoApproveOnImport', e.target.checked)}
              className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500 mt-0.5 accent-emerald-500"
            />
            <div>
              <div className="text-xs font-bold text-emerald-300">
                تأیید خودکار واژگان هنگام ورود فایل (مناسب لیست‌های معتبر)
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                اگر این گزینه فعال باشد، تمام کلمات استخراج‌شده از فایل‌های جدید مستقیماً با وضعیت «تأییدشده» ذخیره می‌شوند و نیازی به بازبینی دستی نیست.
              </p>
            </div>
          </label>

          {/* ZWNJ Strategy */}
          <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800 space-y-2">
            <label className="block text-xs font-bold text-slate-200">
              مدیریت نیم‌فاصله (Zero Width Non-Joiner - \u200c):
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleChange('manageZWNJ', 'preserve_internal')}
                className={`p-2.5 rounded-lg border text-right transition-colors ${
                  config.manageZWNJ === 'preserve_internal'
                    ? 'bg-emerald-500/10 border-emerald-500/60 text-emerald-300 font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <div>حفظ نیم‌فاصله درون‌واژه‌ای</div>
                <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                  مانند: «می‌رود»، «خانه‌ها»
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleChange('manageZWNJ', 'remove_all')}
                className={`p-2.5 rounded-lg border text-right transition-colors ${
                  config.manageZWNJ === 'remove_all'
                    ? 'bg-emerald-500/10 border-emerald-500/60 text-emerald-300 font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <div>حذف کامل نیم‌فاصله‌ها</div>
                <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                  مانند: «میرود»، «خانهها»
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleChange('manageZWNJ', 'space')}
                className={`p-2.5 rounded-lg border text-right transition-colors ${
                  config.manageZWNJ === 'space'
                    ? 'bg-emerald-500/10 border-emerald-500/60 text-emerald-300 font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <div>تبدیل نیم‌فاصله به فاصله</div>
                <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                  تجزیه به بخش‌های مجزا
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Streaming & Chunk Size Settings */}
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-white pb-3 border-b border-slate-800">
          تنظیمات قطعه‌بندی فایل‌های حجیم (Chunk Slicing)
        </h3>

        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-slate-200">اندازه هر قطعه (Chunk Size):</span>
            <span className="font-mono font-bold text-emerald-400">
              {(config.chunkSizeBytes / (1024 * 1024)).toFixed(1)} مگابایت
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {[512 * 1024, 1024 * 1024, 1024 * 1024 * 2, 1024 * 1024 * 5].map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => handleChange('chunkSizeBytes', size)}
                className={`p-2 rounded-lg border text-center transition-colors font-mono ${
                  config.chunkSizeBytes === size
                    ? 'bg-emerald-500/10 border-emerald-500/60 text-emerald-300 font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {size < 1024 * 1024 ? '۵۱۲ کیلوبایت' : `${size / (1024 * 1024)} مگابایت`}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            قطعه‌های ۲ مگابایتی بهترین توازن را بین سرعت انتقال داده در وب‌ورکر و روانی رابط کاربری در دستگاه‌های مختلف فراهم می‌کنند.
          </p>
        </div>
      </div>
    </div>
  );
};
