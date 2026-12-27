import React from 'react';
import {
  LayoutDashboard,
  UploadCloud,
  Cpu,
  Database,
  CheckSquare,
  BarChart3,
  Puzzle,
  Download,
  Settings,
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isDbConnected: boolean;
  totalUniqueWords: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isDbConnected,
  totalUniqueWords,
}) => {
  const menuItems = [
    { id: 'dashboard', label: 'پیشخوان اصلی', icon: LayoutDashboard },
    { id: 'import', label: 'ورود منابع متنی', icon: UploadCloud },
    { id: 'extraction', label: 'استخراج واژگان', icon: Cpu },
    { id: 'database', label: 'بانک واژگان', icon: Database, badge: totalUniqueWords > 0 ? totalUniqueWords : undefined },
    { id: 'validation', label: 'اعتبارسنجی واژه‌ها', icon: CheckSquare },
    { id: 'frequency', label: 'تحلیل بسامد و فراوانی', icon: BarChart3 },
    { id: 'wordchin', label: 'سازگاری با وردچین', icon: Puzzle },
    { id: 'export', label: 'خروجی و ذخیره‌سازی', icon: Download },
    { id: 'settings', label: 'تنظیمات پردازش', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-[#0B0F19] border-l border-slate-800/80 flex flex-col shrink-0 min-h-screen select-none">
      {/* Brand & Logo */}
      <div className="p-4 border-b border-slate-800/80 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-900/40 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-black text-xl shadow-lg shadow-emerald-950/40">
          <span>و</span>
        </div>
        <div className="flex flex-col">
          <div className="text-sm font-extrabold tracking-wide text-white uppercase font-sans">
            WORDCHIN
          </div>
          <div className="text-[11px] font-semibold text-emerald-400 tracking-wider">
            DICTIONARY STUDIO
          </div>
        </div>
      </div>

      {/* Nav Menu */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
          بخش‌های سامانه
        </div>

        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </div>

              {item.badge !== undefined && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/60">
                  {item.badge.toLocaleString('fa-IR')}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Database & System Status Bottom Widget */}
      <div className="p-3.5 m-3 rounded-xl bg-[#111827] border border-slate-800 text-xs">
        <div className="flex items-center justify-between text-slate-400 mb-1.5">
          <span className="flex items-center gap-1.5 font-medium">
            <span
              className={`w-2 h-2 rounded-full ${
                isDbConnected ? 'bg-emerald-500 shadow-sm shadow-emerald-500/50' : 'bg-amber-500'
              }`}
            />
            {isDbConnected ? 'پایگاه IndexedDB متصل' : 'در حال اتصال'}
          </span>
          <span className="text-[10px] text-slate-500 font-mono">v1.0</span>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          تمام پردازش‌ها و داده‌ها به‌صورت ۱۰۰٪ آفلاین و محلی در مرورگر ذخیره می‌شوند.
        </p>
      </div>
    </aside>
  );
};
