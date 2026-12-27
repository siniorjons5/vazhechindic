import React, { useState } from 'react';
import { X, PlusCircle, AlertCircle } from 'lucide-react';
import { countPersianLetters, isValidPersianWord, cleanWord } from '../utils/persianNormalizer';
import { ValidationStatus } from '../types';

interface AddWordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (word: string, status: ValidationStatus, frequency: number) => Promise<void>;
}

export const AddWordModal: React.FC<AddWordModalProps> = ({
  isOpen,
  onClose,
  onAdd,
}) => {
  const [word, setWord] = useState('');
  const [frequency, setFrequency] = useState<number>(1);
  const [status, setStatus] = useState<ValidationStatus>('approved');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const letterCount = countPersianLetters(word);
  const isValid = isValidPersianWord(word) && letterCount >= 3;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cleanWord(word);

    if (!cleaned) {
      setError('لطفاً واژه را وارد کنید.');
      return;
    }

    if (!isValidPersianWord(cleaned)) {
      setError('واژه باید تنها شامل حروف فارسی و نیم‌فاصله مجاز باشد.');
      return;
    }

    if (letterCount < 3) {
      setError('طبق قوانین جدید وردچین، طول واژه باید حداقل ۳ حرف فارسی باشد.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onAdd(cleaned, status, frequency);
      setWord('');
      setFrequency(1);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'خطا در ثبت واژه');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#111827] border border-slate-700 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <PlusCircle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">افزودن دستی واژه جدید</h2>
              <p className="text-xs text-slate-400">ثبت مستقیم در بانک واژگان وردچین</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              واژه فارسی:
            </label>
            <input
              type="text"
              value={word}
              onChange={(e) => {
                setWord(e.target.value);
                setError(null);
              }}
              placeholder="مثال: روشنایی، دانش‌نامه، کتابخانه..."
              className="w-full bg-[#0E1524] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-sans"
              autoFocus
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
              <span>تعداد حروف فارسی: {letterCount} حرف</span>
              {word && (
                <span className={isValid ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                  {isValid ? 'واژه معتبر و مجاز' : 'حداقل ۳ حرف فارسی بدون نویسه لاتین/عدد'}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                تعداد تکرار (بسامد اولیه):
              </label>
              <input
                type="number"
                min={1}
                value={frequency}
                onChange={(e) => setFrequency(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full bg-[#0E1524] border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                وضعیت اعتبارسنجی:
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ValidationStatus)}
                className="w-full bg-[#0E1524] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="approved">تأییدشده</option>
                <option value="pending">در انتظار بررسی</option>
                <option value="rejected">رد شده</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !word.trim() || letterCount < 3}
              className="px-5 py-2 text-xs font-bold text-emerald-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 disabled:pointer-events-none rounded-lg transition-colors shadow-md shadow-emerald-950"
            >
              {isSubmitting ? 'در حال ثبت...' : 'ثبت در بانک واژگان'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
