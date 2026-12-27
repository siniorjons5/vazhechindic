import React, { useState } from 'react';
import { X, Sparkles, FileText, Check } from 'lucide-react';
import { SAMPLE_TEXTS, SampleTextItem } from '../data/sampleTexts';

interface PasteTextModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (text: string, title: string) => void;
}

export const PasteTextModal: React.FC<PasteTextModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [text, setText] = useState('');
  const [selectedSample, setSelectedSample] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSelectSample = (sample: SampleTextItem) => {
    setSelectedSample(sample.id);
    setText(sample.content);
  };

  const handleProcess = () => {
    if (!text.trim()) return;
    const title = selectedSample
      ? SAMPLE_TEXTS.find((s) => s.id === selectedSample)?.title || 'متن نمونه'
      : 'متن مستقیم کاربری';
    onSubmit(text, title);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#111827] border border-slate-700 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm lg:text-base font-bold text-white">
                ورود مستقیم متن و نمونه‌های آزمایشی
              </h2>
              <p className="text-xs text-slate-400">
                متن دلخواه خود را تایپ یا جای‌گذاری کنید یا یکی از متون نمونه را برگزینید.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {/* Sample quick picks */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>انتخاب متون نمونه برای آزمایش فوری سامانه:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SAMPLE_TEXTS.map((sample) => (
                <button
                  key={sample.id}
                  onClick={() => handleSelectSample(sample)}
                  className={`text-right p-3 rounded-xl border text-xs transition-all flex flex-col justify-between ${
                    selectedSample === sample.id
                      ? 'bg-emerald-500/10 border-emerald-500/60 text-emerald-200 ring-1 ring-emerald-500/30'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-100 flex items-center gap-1">
                      {sample.title}
                    </span>
                    {selectedSample === sample.id && (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                    {sample.description}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Textarea */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300">محتوای متنی:</span>
              <span className="text-slate-500 font-mono">
                {text.length.toLocaleString('fa-IR')} کاراکتر
              </span>
            </div>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setSelectedSample(null);
              }}
              rows={9}
              placeholder="متن فارسی خود را در اینجا جای‌گذاری (Paste) کنید..."
              className="w-full bg-[#0E1524] border border-slate-700/80 rounded-xl p-3 text-xs lg:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-sans leading-relaxed resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-[#0E1524] flex items-center justify-between gap-3">
          <button
            onClick={() => {
              setText('');
              setSelectedSample(null);
            }}
            className="px-3 py-2 text-xs text-slate-400 hover:text-slate-200 transition-colors"
          >
            پاک کردن متن
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              انصراف
            </button>
            <button
              onClick={handleProcess}
              disabled={!text.trim()}
              className="px-5 py-2 text-xs font-bold text-emerald-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 disabled:pointer-events-none rounded-lg shadow-md shadow-emerald-900/30 transition-all flex items-center gap-1.5"
            >
              <span>شروع استخراج واژگان</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
