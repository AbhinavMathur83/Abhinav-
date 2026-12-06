import { FormEvent, useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { AddMode, AppSettings, Category, Expense, Income } from '../types';
import { getLocalDateStr } from '../utils';
import {
  INCOME_SOURCES,
  PAYMENT_METHODS,
  getLocalizedCategoryName,
  translate,
} from '../i18n';

interface AddEntryViewProps {
  mode: AddMode;
  onModeChange: (mode: AddMode) => void;
  categories: Category[];
  settings: AppSettings;
  editingExpense: Expense | null;
  editingIncome: Income | null;
  onSaveExpense: (
    payload: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>,
    editId: string | null,
    stayOnForm: boolean,
  ) => void;
  onSaveIncome: (
    payload: Omit<Income, 'id' | 'createdAt' | 'updatedAt'>,
    editId: string | null,
  ) => void;
  onCancelEdit: () => void;
}

export function AddEntryView({
  mode,
  onModeChange,
  categories,
  settings,
  editingExpense,
  editingIncome,
  onSaveExpense,
  onSaveIncome,
  onCancelEdit,
}: AddEntryViewProps) {
  const { lang, currency } = settings;
  const t = (k: string) => translate(lang, k);

  // Expense fields
  const [expAmount, setExpAmount] = useState('');
  const [expCat, setExpCat] = useState(categories[0]?.id || 'cat_grocery');
  const [expDate, setExpDate] = useState(getLocalDateStr());
  const [expTime, setExpTime] = useState('');
  const [expMethod, setExpMethod] = useState('UPI');
  const [expMerchant, setExpMerchant] = useState('');
  const [expNotes, setExpNotes] = useState('');

  // Income fields
  const [incAmount, setIncAmount] = useState('');
  const [incSource, setIncSource] = useState('Salary');
  const [incDate, setIncDate] = useState(getLocalDateStr());
  const [incMethod, setIncMethod] = useState('Bank Transfer');
  const [incNotes, setIncNotes] = useState('');

  useEffect(() => {
    if (editingExpense) {
      setExpAmount(String(editingExpense.amount));
      setExpCat(editingExpense.categoryId);
      setExpDate(editingExpense.date);
      setExpTime(editingExpense.time || '');
      setExpMethod(editingExpense.paymentMethod || 'UPI');
      setExpMerchant(editingExpense.merchant || '');
      setExpNotes(editingExpense.notes || '');
    } else {
      setExpAmount('');
      setExpCat((prev) => (categories.some((c) => c.id === prev) ? prev : categories[0]?.id || 'cat_grocery'));
      setExpDate(getLocalDateStr());
      setExpTime('');
      setExpMethod('UPI');
      setExpMerchant('');
      setExpNotes('');
    }
  }, [editingExpense, categories]);

  useEffect(() => {
    if (editingIncome) {
      setIncAmount(String(editingIncome.amount));
      setIncSource(editingIncome.source);
      setIncDate(editingIncome.date);
      setIncMethod(editingIncome.paymentMethod || 'Bank Transfer');
      setIncNotes(editingIncome.notes || '');
    } else {
      setIncAmount('');
      setIncSource('Salary');
      setIncDate(getLocalDateStr());
      setIncMethod('Bank Transfer');
      setIncNotes('');
    }
  }, [editingIncome]);

  const handleExpenseSubmit = (e: FormEvent, stay = false) => {
    e.preventDefault();
    const num = parseFloat(expAmount);
    if (!num || num <= 0 || !expCat || !expDate) return;
    onSaveExpense(
      {
        amount: num,
        categoryId: expCat,
        date: expDate,
        time: expTime,
        paymentMethod: expMethod,
        merchant: expMerchant.trim(),
        notes: expNotes.trim(),
      },
      editingExpense?.id || null,
      stay,
    );
    if (stay && !editingExpense) {
      setExpAmount('');
      setExpMerchant('');
      setExpNotes('');
    }
  };

  const handleIncomeSubmit = (e: FormEvent) => {
    e.preventDefault();
    const num = parseFloat(incAmount);
    if (!num || num <= 0 || !incDate) return;
    onSaveIncome(
      {
        amount: num,
        source: incSource,
        date: incDate,
        paymentMethod: incMethod,
        notes: incNotes.trim(),
      },
      editingIncome?.id || null,
    );
  };

  return (
    <section className="max-w-2xl mx-auto space-y-4">
      <div className="grid grid-cols-2 gap-2 p-1.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => onModeChange('expense')}
          className={`py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
            mode === 'expense'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <ArrowUpRight className="w-4 h-4" />
          <span>{t('tab_add_exp')}</span>
        </button>
        <button
          type="button"
          onClick={() => onModeChange('income')}
          className={`py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
            mode === 'income'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <ArrowDownLeft className="w-4 h-4" />
          <span>{t('tab_add_inc')}</span>
        </button>
      </div>

      {mode === 'expense' ? (
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {editingExpense ? t('edit') : t('record_expense')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('record_exp_sub')}</p>
            </div>
            {editingExpense && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium cursor-pointer"
              >
                {t('cancel')}
              </button>
            )}
          </div>

          <form onSubmit={(e) => handleExpenseSubmit(e, false)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  {t('amount')} ({currency}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-lg font-semibold font-mono-num"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">{t('category')} *</label>
                <select
                  required
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {getLocalizedCategoryName(lang, c)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">{t('date')} *</label>
                <input
                  type="date"
                  required
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">{t('time')}</label>
                <input
                  type="time"
                  value={expTime}
                  onChange={(e) => setExpTime(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">{t('payment_method')}</label>
                <select
                  value={expMethod}
                  onChange={(e) => setExpMethod(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {PAYMENT_METHODS.filter((m) => m !== 'Cheque').map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">{t('merchant')}</label>
              <input
                type="text"
                maxLength={80}
                value={expMerchant}
                onChange={(e) => setExpMerchant(e.target.value)}
                placeholder={t('merchant_ph')}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">{t('notes')}</label>
              <textarea
                rows={2}
                maxLength={250}
                value={expNotes}
                onChange={(e) => setExpNotes(e.target.value)}
                placeholder={t('notes_ph')}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 py-3 px-6 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold transition cursor-pointer"
              >
                {editingExpense ? t('save') : t('save_expense')}
              </button>
              {!editingExpense && (
                <button
                  type="button"
                  onClick={(e) => handleExpenseSubmit(e as unknown as FormEvent, true)}
                  className="py-3 px-5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium text-sm transition cursor-pointer"
                >
                  {t('save_another')}
                </button>
              )}
            </div>
          </form>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {editingIncome ? t('edit') : t('record_income')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('record_inc_sub')}</p>
            </div>
            {editingIncome && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium cursor-pointer"
              >
                {t('cancel')}
              </button>
            )}
          </div>

          <form onSubmit={handleIncomeSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  {t('amount')} ({currency}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={incAmount}
                  onChange={(e) => setIncAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-lg font-semibold text-emerald-600 font-mono-num"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">{t('inc_source')} *</label>
                <select
                  required
                  value={incSource}
                  onChange={(e) => setIncSource(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {INCOME_SOURCES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {lang === 'hi' ? s.labelHi : s.labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">{t('date')} *</label>
                <input
                  type="date"
                  required
                  value={incDate}
                  onChange={(e) => setIncDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">{t('received_via')}</label>
                <select
                  value={incMethod}
                  onChange={(e) => setIncMethod(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">{t('notes')}</label>
              <textarea
                rows={2}
                maxLength={250}
                value={incNotes}
                onChange={(e) => setIncNotes(e.target.value)}
                placeholder={t('notes_ph')}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition cursor-pointer"
            >
              {editingIncome ? t('save') : t('save_income')}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
