import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AppSettings, Category, CombinedTransaction, ToastMessage } from '../types';
import { formatCurrency, formatVerboseDate, getCategoryById } from '../utils';
import { getLocalizedCategoryName, translate } from '../i18n';

interface CategoryModalProps {
  open: boolean;
  editingCategory: Category | null;
  settings: AppSettings;
  onClose: () => void;
  onSave: (payload: { id: string | null; name: string; icon: string; color: string }) => void;
}

export function CategoryModal({
  open,
  editingCategory,
  settings,
  onClose,
  onSave,
}: CategoryModalProps) {
  const t = (k: string) => translate(settings.lang, k);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📦');
  const [color, setColor] = useState('#10b981');

  useEffect(() => {
    if (editingCategory) {
      setName(editingCategory.name);
      setIcon(editingCategory.icon);
      setColor(editingCategory.color);
    } else {
      setName('');
      setIcon('🏷️');
      setColor('#10b981');
    }
  }, [editingCategory, open]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: editingCategory?.id || null,
      name: name.trim(),
      icon: icon.trim() || '📦',
      color,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-xl">
        <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">
          {editingCategory ? t('edit') : t('btn_add_cat').replace(/^\+\s*/, '')}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">{t('cat_name_lbl')}</label>
            <input
              type="text"
              required
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">{t('emoji_icon')}</label>
              <input
                type="text"
                maxLength={4}
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">{t('color_lbl')}</label>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full h-10 p-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-medium cursor-pointer"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold cursor-pointer"
            >
              {t('save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface RecurringModalProps {
  open: boolean;
  categories: Category[];
  settings: AppSettings;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    amount: number;
    dayOfMonth: number;
    categoryId: string;
    paymentMethod: string;
  }) => void;
}

export function RecurringModal({
  open,
  categories,
  settings,
  onClose,
  onSave,
}: RecurringModalProps) {
  const { lang } = settings;
  const t = (k: string) => translate(lang, k);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('5');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || 'cat_rent');
  const [method, setMethod] = useState('UPI');

  useEffect(() => {
    if (open) {
      setTitle('');
      setAmount('');
      setDay('5');
      setCategoryId(categories[0]?.id || 'cat_rent');
      setMethod('UPI');
    }
  }, [open, categories]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!title.trim() || !amt || amt <= 0) return;
    onSave({
      title: title.trim(),
      amount: amt,
      dayOfMonth: Math.min(28, Math.max(1, Number(day) || 1)),
      categoryId,
      paymentMethod: method,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-xl">
        <h3 className="text-lg font-bold mb-4 text-slate-900 dark:text-white">
          {t('add_rec_modal')}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">{t('bill_title')}</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="House Rent / Wi-Fi"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">{t('amount')} *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">{t('due_day')}</label>
              <input
                type="number"
                min="1"
                max="28"
                required
                value={day}
                onChange={(e) => setDay(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono-num"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium mb-1">{t('category')}</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {getLocalizedCategoryName(lang, c)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">{t('method_short')}</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cash">Cash</option>
                <option value="Credit Card">Credit Card</option>
                <option value="Debit Card">Debit Card</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-medium cursor-pointer"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold cursor-pointer"
            >
              {t('save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  settings: AppSettings;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  settings,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const t = (k: string) => translate(settings.lang, k);
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-sm w-full p-6 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h3>
        <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-medium cursor-pointer"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
          >
            {t('confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

interface DetailModalProps {
  item: CombinedTransaction | null;
  categories: Category[];
  settings: AppSettings;
  onClose: () => void;
  onEdit: (id: string, kind: 'expense' | 'income') => void;
  onDelete: (id: string, kind: 'expense' | 'income') => void;
}

export function DetailModal({
  item,
  categories,
  settings,
  onClose,
  onEdit,
  onDelete,
}: DetailModalProps) {
  if (!item) return null;
  const { lang, currency } = settings;
  const t = (k: string) => translate(lang, k);
  const isInc = item.kind === 'income';
  const cat = isInc
    ? { id: 'inc', icon: '💰', color: '#10b981', name: item.source }
    : getCategoryById(categories, item.categoryId);
  const cname = isInc ? item.source : getLocalizedCategoryName(lang, cat);

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-800 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t('tx_details')}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('cancel')}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0"
            style={{ backgroundColor: `${cat.color}25` }}
          >
            {cat.icon}
          </div>
          <div>
            <p className="font-bold text-lg text-slate-900 dark:text-white">{cname}</p>
            <p
              className={`text-xl font-bold font-mono-num ${
                isInc ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {isInc ? '+' : '-'}
              {formatCurrency(item.amount, currency)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-y-2 text-xs sm:text-sm">
          <span className="text-slate-400">{t('date')}:</span>
          <span className="font-medium">{formatVerboseDate(item.date, lang)}</span>
          <span className="text-slate-400">{t('method_short')}:</span>
          <span className="font-medium">{item.paymentMethod}</span>
          {!isInc && (
            <>
              <span className="text-slate-400">{t('merchant')}:</span>
              <span className="font-medium">{item.merchant || '—'}</span>
            </>
          )}
          <span className="text-slate-400">{t('notes')}:</span>
          <span className="font-medium">{item.notes || '—'}</span>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => onEdit(item.id, item.kind)}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-medium cursor-pointer"
          >
            {t('edit')}
          </button>
          <button
            type="button"
            onClick={() => onDelete(item.id, item.kind)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium cursor-pointer"
          >
            {t('delete')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastContainer({ toasts }: { toasts: ToastMessage[] }) {
  return (
    <div id="toast-container" className="fixed bottom-20 md:bottom-6 right-4 z-50 space-y-2 pointer-events-none">
      {toasts.map((toast) => {
        const bg =
          toast.type === 'error'
            ? 'bg-rose-600'
            : toast.type === 'warn'
              ? 'bg-amber-600'
              : 'bg-slate-900 dark:bg-emerald-600';
        return (
          <div
            key={toast.id}
            className={`${bg} text-white px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium`}
          >
            {toast.message}
          </div>
        );
      })}
    </div>
  );
}
