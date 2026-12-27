import React, { useState } from 'react';
import {
  Search,
  ArrowUpDown,
  Trash2,
  CheckCircle2,
  XCircle,
  Plus,
  Filter,
  Download,
  CheckSquare,
  Square,
  ChevronRight,
  ChevronLeft,
  ChevronsRight,
  ChevronsLeft,
  FileSpreadsheet,
} from 'lucide-react';
import { WordEntry, WordFilter, ValidationStatus } from '../types';

interface VocabularyTableProps {
  words: WordEntry[];
  totalCount: number;
  filter: WordFilter;
  onFilterChange: (newFilter: Partial<WordFilter>) => void;
  page: number;
  pageSize: number;
  onPageChange: (newPage: number) => void;
  onPageSizeChange: (newSize: number) => void;
  onDeleteWord: (word: string) => Promise<void>;
  onBulkDelete: (words: string[]) => Promise<void>;
  onUpdateStatus: (word: string, status: ValidationStatus) => Promise<void>;
  onBulkUpdateStatus: (words: string[], status: ValidationStatus) => Promise<void>;
  onOpenAddModal: () => void;
  onExportFiltered: () => void;
}

export const VocabularyTable: React.FC<VocabularyTableProps> = ({
  words,
  totalCount,
  filter,
  onFilterChange,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onDeleteWord,
  onBulkDelete,
  onUpdateStatus,
  onBulkUpdateStatus,
  onOpenAddModal,
  onExportFiltered,
}) => {
  const [selectedWords, setSelectedWords] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  // Toggle selection for a single word
  const toggleSelectWord = (word: string) => {
    const next = new Set(selectedWords);
    if (next.has(word)) {
      next.delete(word);
    } else {
      next.add(word);
    }
    setSelectedWords(next);
  };

  // Toggle select all on current page
  const toggleSelectAllPage = () => {
    if (words.every((w) => selectedWords.has(w.word))) {
      // Unselect current page
      const next = new Set(selectedWords);
      words.forEach((w) => next.delete(w.word));
      setSelectedWords(next);
    } else {
      // Select current page
      const next = new Set(selectedWords);
      words.forEach((w) => next.add(w.word));
      setSelectedWords(next);
    }
  };

  const handleBulkDeleteSelected = async () => {
    if (selectedWords.size === 0) return;
    if (
      !confirm(
        `آیا از حذف ${selectedWords.size.toLocaleString('fa-IR')} واژه انتخاب‌شده اطمینان دارید؟`
      )
    ) {
      return;
    }
    try {
      setIsDeleting(true);
      await onBulkDelete(Array.from(selectedWords));
      setSelectedWords(new Set());
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkApproveSelected = async () => {
    if (selectedWords.size === 0) return;
    await onBulkUpdateStatus(Array.from(selectedWords), 'approved');
    setSelectedWords(new Set());
  };

  const handleBulkRejectSelected = async () => {
    if (selectedWords.size === 0) return;
    await onBulkUpdateStatus(Array.from(selectedWords), 'rejected');
    setSelectedWords(new Set());
  };

  const isAllPageSelected = words.length > 0 && words.every((w) => selectedWords.has(w.word));

  const handleSortToggle = (field: 'frequency' | 'word' | 'length') => {
    if (filter.sortBy === field) {
      onFilterChange({ sortOrder: filter.sortOrder === 'asc' ? 'desc' : 'asc' });
    } else {
      onFilterChange({ sortBy: field, sortOrder: field === 'word' ? 'asc' : 'desc' });
    }
  };

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-2xl p-5 space-y-4">
      {/* Top Controls: Search, Filters, Add Word */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            <span>بانک واژگان استخراج‌شده</span>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {totalCount.toLocaleString('fa-IR')} واژه
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            جدول نمایش، فیلتر، اعتبارسنجی و مدیریت کلمات بازی وردچین
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={onOpenAddModal}
            className="px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-950 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>افزودن دستی واژه</span>
          </button>

          <button
            onClick={onExportFiltered}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-colors"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>دانلود این لیست</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-3 bg-slate-900/60 border border-slate-800/80 rounded-xl text-xs">
        {/* Search */}
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={filter.searchTerm}
            onChange={(e) => onFilterChange({ searchTerm: e.target.value })}
            placeholder="جست‌وجوی واژه..."
            className="w-full bg-[#0E1524] border border-slate-700 rounded-lg pr-9 pl-3 py-1.5 text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* Letter Length Filter */}
        <div className="flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <select
            value={filter.minLetters || ''}
            onChange={(e) =>
              onFilterChange({
                minLetters: e.target.value ? parseInt(e.target.value) : undefined,
                maxLetters: e.target.value ? parseInt(e.target.value) : undefined,
              })
            }
            className="w-full bg-[#0E1524] border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
          >
            <option value="">همه طول‌ها (۳+ حرف)</option>
            <option value="3">فقط ۳ حرفی</option>
            <option value="4">فقط ۴ حرفی</option>
            <option value="5">فقط ۵ حرفی</option>
            <option value="6">فقط ۶ حرفی</option>
            <option value="7">فقط ۷ حرفی</option>
            <option value="8">فقط ۸ حرفی</option>
          </select>
        </div>

        {/* Minimum Frequency */}
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 shrink-0">حداقل بسامد:</span>
          <select
            value={filter.minFrequency || ''}
            onChange={(e) =>
              onFilterChange({
                minFrequency: e.target.value ? parseInt(e.target.value) : undefined,
              })
            }
            className="w-full bg-[#0E1524] border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
          >
            <option value="">همه بسامدها (۱+)</option>
            <option value="2">بسامد ۲ و بالاتر</option>
            <option value="5">بسامد ۵ و بالاتر</option>
            <option value="10">بسامد ۱۰ و بالاتر (بسامد بالا)</option>
            <option value="50">بسامد ۵۰ و بالاتر</option>
          </select>
        </div>

        {/* Validation Status */}
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 shrink-0">وضعیت:</span>
          <select
            value={filter.status || 'all'}
            onChange={(e) =>
              onFilterChange({
                status: e.target.value as ValidationStatus | 'all',
              })
            }
            className="w-full bg-[#0E1524] border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
          >
            <option value="all">همه وضعیت‌ها</option>
            <option value="approved">فقط تأییدشده‌ها</option>
            <option value="pending">در انتظار بازبینی</option>
            <option value="rejected">رد شده‌ها</option>
          </select>
        </div>

        {/* Page size */}
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 shrink-0">تعداد در صفحه:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(parseInt(e.target.value))}
            className="w-full bg-[#0E1524] border border-slate-700 rounded-lg px-2 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
          >
            <option value="25">۲۵ رکورد</option>
            <option value="50">۵۰ رکورد</option>
            <option value="100">۱۰۰ رکورد</option>
            <option value="250">۲۵۰ رکورد</option>
            <option value="500">۵۰۰ رکورد</option>
          </select>
        </div>
      </div>

      {/* Batch Operations Bar (Visible when items selected) */}
      {selectedWords.size > 0 && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-500/40 rounded-xl flex items-center justify-between gap-3 text-xs flex-wrap animate-in fade-in duration-150">
          <div className="flex items-center gap-2 text-emerald-300 font-semibold">
            <span>{selectedWords.size.toLocaleString('fa-IR')} واژه انتخاب شده است</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleBulkApproveSelected}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-medium flex items-center gap-1 transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>تأیید گروهی</span>
            </button>
            <button
              onClick={handleBulkRejectSelected}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-medium flex items-center gap-1 transition-colors"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>رد گروهی</span>
            </button>
            <button
              onClick={handleBulkDeleteSelected}
              disabled={isDeleting}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-medium flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف گروهی</span>
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-right text-xs">
          <thead>
            <tr className="bg-slate-900/80 border-b border-slate-800 text-slate-400 font-semibold select-none">
              <th className="py-3 px-3 w-10 text-center">
                <button
                  onClick={toggleSelectAllPage}
                  className="text-slate-400 hover:text-slate-200 transition-colors"
                  title="انتخاب همه در این صفحه"
                >
                  {isAllPageSelected ? (
                    <CheckSquare className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Square className="w-4 h-4" />
                  )}
                </button>
              </th>
              <th className="py-3 px-3 w-16 text-center font-mono">شماره</th>
              <th className="py-3 px-3">
                <button
                  onClick={() => handleSortToggle('word')}
                  className="flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <span>واژه</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-3 text-center">
                <button
                  onClick={() => handleSortToggle('length')}
                  className="flex items-center gap-1.5 justify-center hover:text-white transition-colors"
                >
                  <span>تعداد حروف</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-3 text-center">
                <button
                  onClick={() => handleSortToggle('frequency')}
                  className="flex items-center gap-1.5 justify-center hover:text-white transition-colors"
                >
                  <span>فراوانی (بسامد)</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-3 text-center">وضعیت اعتبارسنجی</th>
              <th className="py-3 px-3 text-left pl-4">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 bg-[#0E1524]">
            {words.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400">
                  واژه‌ای مطابق با فیلترهای جست‌وجو یافت نشد.
                </td>
              </tr>
            ) : (
              words.map((item, idx) => {
                const rowNumber = (page - 1) * pageSize + idx + 1;
                const isSelected = selectedWords.has(item.word);

                return (
                  <tr
                    key={item.word}
                    className={`hover:bg-slate-900/50 transition-colors ${
                      isSelected ? 'bg-emerald-500/5' : ''
                    }`}
                  >
                    {/* Checkbox */}
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => toggleSelectWord(item.word)}
                        className="text-slate-400 hover:text-slate-200"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </td>

                    {/* Row Number */}
                    <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-[11px]">
                      {rowNumber.toLocaleString('fa-IR')}
                    </td>

                    {/* Word */}
                    <td className="py-2.5 px-3 font-bold text-slate-100 text-sm">
                      {item.word}
                    </td>

                    {/* Letter Count */}
                    <td className="py-2.5 px-3 text-center">
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/60">
                        {item.length} حرف
                      </span>
                    </td>

                    {/* Frequency */}
                    <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-400">
                      {item.frequency.toLocaleString('fa-IR')}
                    </td>

                    {/* Status */}
                    <td className="py-2.5 px-3 text-center">
                      {item.validationStatus === 'approved' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>تأییدشده</span>
                        </span>
                      )}
                      {item.validationStatus === 'pending' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                          <span>در انتظار بررسی</span>
                        </span>
                      )}
                      {item.validationStatus === 'rejected' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                          <XCircle className="w-3 h-3" />
                          <span>رد شده</span>
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-2.5 px-3 text-left pl-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {item.validationStatus !== 'approved' && (
                          <button
                            onClick={() => onUpdateStatus(item.word, 'approved')}
                            className="p-1 rounded text-slate-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                            title="تأیید واژه"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {item.validationStatus !== 'rejected' && (
                          <button
                            onClick={() => onUpdateStatus(item.word, 'rejected')}
                            className="p-1 rounded text-slate-400 hover:text-amber-400 hover:bg-amber-500/10 transition-colors"
                            title="رد واژه"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          onClick={() => {
                            if (confirm(`آیا از حذف واژه «${item.word}» اطمینان دارید؟`)) {
                              onDeleteWord(item.word);
                            }
                          }}
                          className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          title="حذف واژه"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
        <div>
          <span>نمایش صفحه </span>
          <span className="font-mono font-bold text-slate-200">
            {page.toLocaleString('fa-IR')}
          </span>
          <span> از </span>
          <span className="font-mono font-bold text-slate-200">
            {totalPages.toLocaleString('fa-IR')}
          </span>
          <span> ({totalCount.toLocaleString('fa-IR')} واژه در کل)</span>
        </div>

        <div className="flex items-center gap-1">
          {/* First Page */}
          <button
            onClick={() => onPageChange(1)}
            disabled={page <= 1}
            className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            title="صفحه اول"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>

          {/* Previous Page */}
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            title="صفحه قبل"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Page indicator pills */}
          <span className="px-3 py-1 font-mono font-bold text-slate-200 bg-slate-800 border border-slate-700 rounded-lg">
            {page.toLocaleString('fa-IR')}
          </span>

          {/* Next Page */}
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            title="صفحه بعد"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Last Page */}
          <button
            onClick={() => onPageChange(totalPages)}
            disabled={page >= totalPages}
            className="p-1.5 rounded-lg border border-slate-700 hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            title="صفحه آخر"
          >
            <ChevronsLeft className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
