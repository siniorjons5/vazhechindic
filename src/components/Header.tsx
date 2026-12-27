import React, { useState } from 'react';
import { Search, Bell, Settings, User, CheckCircle2, Info, X } from 'lucide-react';

interface HeaderProps {
  currentTab: string;
  onSearch: (term: string) => void;
  searchTerm: string;
  onOpenSettings: () => void;
  totalWords: number;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onSearch,
  searchTerm,
  onOpenSettings,
  totalWords,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);

  const getTabTitle = (tab: string) => {
    switch (tab) {
      case 'dashboard':
        return { title: 'پیشخوان مدیریت', subtitle: 'سامانه استخراج و سازماندهی واژگان زبان فارسی' };
      case 'import':
        return { title: 'ورود منابع متنی', subtitle: 'افزودن فایل‌های متنی بزرگ یا ورود مستقیم متن' };
      case 'extraction':
        return { title: 'پردازش و استخراج', subtitle: 'نظارت بر فرآیند قطعه‌بندی و نرمال‌سازی کلمات' };
      case 'database':
        return { title: 'بانک واژگان استخراج‌شده', subtitle: 'مشاهده، جستجو، مرتب‌سازی و ویرایش واژگان' };
      case 'validation':
        return { title: 'اعتبارسنجی واژه‌ها', subtitle: 'بررسی صحت املایی و ساختار کلمات برای بازی وردچین' };
      case 'frequency':
        return { title: 'تحلیل بسامد و فراوانی', subtitle: 'نمودارهای توزیع آماری و کلمات پرتکرار' };
      case 'wordchin':
        return { title: 'سازگاری با بازی وردچین', subtitle: 'فیلتر اختصاصی کلمات ۳، ۴، ۵، ۶، ۷ و ۸ حرفی برای مراحل بازی' };
      case 'export':
        return { title: 'خروجی و ذخیره‌سازی', subtitle: 'دریافت خروجی‌های TXT، JSON، CSV و نسخه مستقل آفلاین' };
      case 'settings':
        return { title: 'تنظیمات الگوریتم', subtitle: 'پیکربندی طول کلمات، اعراب، نیم‌فاصله و قطعات Chunk' };
      default:
        return { title: 'پیشخوان مدیریت', subtitle: 'مدیریت و استخراج واژگان فارسی' };
    }
  };

  const { title, subtitle } = getTabTitle(currentTab);

  return (
    <header className="sticky top-0 z-30 h-16 bg-[#0E1524]/90 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-6 flex items-center justify-between gap-4">
      {/* Title & Context */}
      <div className="flex flex-col min-w-0">
        <h1 className="text-base lg:text-lg font-bold text-white tracking-tight flex items-center gap-2 truncate">
          <span>{title}</span>
          <span className="hidden sm:inline-block text-xs font-normal text-slate-500 font-mono">|</span>
          <span className="hidden sm:inline-block text-xs font-medium text-slate-400 font-sans truncate">
            {subtitle}
          </span>
        </h1>
      </div>

      {/* Center Search Bar */}
      <div className="flex-1 max-w-md mx-2">
        <div className="relative">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="جست‌وجوی سریع واژه، ریشه، یا فایل..."
            className="w-full bg-[#151E2E] border border-slate-700/80 rounded-lg pr-10 pl-8 py-1.5 text-xs lg:text-sm text-slate-200 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 transition-colors"
          />
          {searchTerm && (
            <button
              onClick={() => onSearch('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors relative"
            title="گزارش رویدادها"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-[#0E1524]"></span>
          </button>

          {showNotifications && (
            <div className="absolute left-0 mt-2 w-72 bg-[#151E2E] border border-slate-700 rounded-xl shadow-2xl p-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-xs text-slate-300 font-semibold">
                <span>پیام‌های سامانه</span>
                <button
                  onClick={() => setShowNotifications(false)}
                  className="text-slate-400 hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="mt-2 space-y-2 text-xs">
                <div className="p-2 bg-slate-900/60 rounded-lg flex items-start gap-2 text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-emerald-400">موتور پردازش آماده است</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      بانک واژگان آفلاین با {totalWords.toLocaleString('fa-IR')} واژه متصل است.
                    </div>
                  </div>
                </div>
                <div className="p-2 bg-slate-900/60 rounded-lg flex items-start gap-2 text-slate-300">
                  <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-cyan-400">پشتیبانی از فایل‌های گیگابایتی</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      سیستم با قطعه‌بندی ۲ مگابایتی و وب‌ورکر فعال است.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Settings button */}
        <button
          onClick={onOpenSettings}
          className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          title="تنظیمات الگوریتم"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Profile Pill */}
        <div className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg bg-[#151E2E] border border-slate-800 text-slate-300 text-xs">
          <div className="w-6 h-6 rounded-md bg-emerald-600/30 text-emerald-400 flex items-center justify-center font-bold text-xs">
            <User className="w-3.5 h-3.5" />
          </div>
          <span className="hidden md:inline font-medium">کاربر وردچین</span>
        </div>
      </div>
    </header>
  );
};
