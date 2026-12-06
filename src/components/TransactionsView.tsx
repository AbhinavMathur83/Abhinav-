import { useMemo } from 'react';
import { Download, Pencil, Trash2 } from 'lucide-react';
import { AppSettings, Category, CombinedTransaction, Expense, Income } from '../types';
import {
  downloadCSV,
  formatCurrency,
  formatDisplayDate,
  formatVerboseDate,
  getCategoryById,
  getLocalDateStr,
  parseLocalDate,
  sumAmount,
} from '../utils';
import { PAYMENT_METHODS, getLocalizedCategoryName, getLocalizedMonthName, translate } from '../i18n';

export interface TxFiltersState {
  search: string;
  type: 'all' | 'expense' | 'income';
  categoryId: string;
  method: string;
  groupBy: 'day' | 'week' | 'month';
  startDate: string;
  endDate: string;
}

interface TransactionsViewProps {
  expenses: Expense[];
  incomes: Income[];
  categories: Category[];
  settings: AppSettings;
  filters: TxFiltersState;
  onFiltersChange: (next: TxFiltersState) => void;
  onOpenAdd: () => void;
  onOpenDetail: (id: string, kind: 'expense' | 'income') => void;
  onEdit: (id: string, kind: 'expense' | 'income') => void;
  onDelete: (id: string, kind: 'expense' | 'income') => void;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'warn') => void;
}

export function TransactionsView({
  expenses,
  incomes,
  categories,
  settings,
  filters,
  onFiltersChange,
  onOpenAdd,
  onOpenDetail,
  onEdit,
  onDelete,
  onShowToast,
}: TransactionsViewProps) {
  const { lang, currency } = settings;
  const t = (k: string) => translate(lang, k);

  const filteredList = useMemo<CombinedTransaction[]>(() => {
    const q = filters.search.trim().toLowerCase();
    const list: CombinedTransaction[] = [];
    if (filters.type === 'all' || filters.type === 'expense') {
      list.push(...expenses.map((e) => ({ ...e, kind: 'expense' as const })));
    }
    if ((filters.type === 'all' || filters.type === 'income') && !filters.categoryId) {
      list.push(...incomes.map((i) => ({ ...i, kind: 'income' as const })));
    }

    return list
      .filter((item) => {
        if (item.kind === 'expense' && filters.categoryId && item.categoryId !== filters.categoryId) {
          return false;
        }
        if (filters.method && item.paymentMethod !== filters.method) return false;
        if (filters.startDate && item.date < filters.startDate) return false;
        if (filters.endDate && item.date > filters.endDate) return false;
        if (q) {
          const cat = item.kind === 'expense' ? getCategoryById(categories, item.categoryId) : null;
          const title = cat ? `${cat.name} ${getLocalizedCategoryName(lang, cat)}` : (item as Income).source;
          const merchant = item.kind === 'expense' ? item.merchant || '' : '';
          const haystack = `${title} ${merchant} ${item.notes || ''} ${item.paymentMethod || ''} ${item.amount} ${formatDisplayDate(item.date)}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aTime = a.kind === 'expense' ? a.time || '' : '';
        const bTime = b.kind === 'expense' ? b.time || '' : '';
        return `${b.date}${bTime}${b.createdAt}`.localeCompare(`${a.date}${aTime}${a.createdAt}`);
      });
  }, [expenses, incomes, categories, filters, lang]);

  const expTotal = sumAmount(filteredList.filter((x) => x.kind === 'expense'));
  const incTotal = sumAmount(filteredList.filter((x) => x.kind === 'income'));

  const grouped = useMemo(() => {
    const groups = new Map<string, { label: string; items: CombinedTransaction[] }>();
    filteredList.forEach((item) => {
      let key: string;
      let label: string;
      if (filters.groupBy === 'day') {
        key = item.date;
        label = formatVerboseDate(item.date, lang);
      } else if (filters.groupBy === 'week') {
        const d = parseLocalDate(item.date);
        const mon = new Date(d);
        mon.setDate(d.getDate() - (d.getDay() === 0 ? 6 : d.getDay() - 1));
        const sun = new Date(mon);
        sun.setDate(mon.getDate() + 6);
        key = getLocalDateStr(mon);
        label = `${formatDisplayDate(key)} – ${formatDisplayDate(getLocalDateStr(sun))}`;
      } else {
        key = item.date.slice(0, 7);
        const [y, m] = key.split('-').map(Number);
        label = `${getLocalizedMonthName(lang, m - 1)} ${y}`;
      }
      if (!groups.has(key)) groups.set(key, { label, items: [] });
      groups.get(key)!.items.push(item);
    });
    return Array.from(groups.entries());
  }, [filteredList, filters.groupBy, lang]);

  const handleExportCSV = () => {
    if (filteredList.length === 0) {
      onShowToast(t('no_data'), 'error');
      return;
    }
    downloadCSV(filteredList, categories, lang, `hisabbook_${getLocalDateStr()}.csv`);
  };

  const resetFilters = () => {
    onFiltersChange({
      search: '',
      type: 'all',
      categoryId: '',
      method: '',
      groupBy: filters.groupBy,
      startDate: '',
      endDate: '',
    });
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('nav_transactions')}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('tx_sub')}</p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenAdd}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
          >
            {t('btn_add_entry')}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
            placeholder={t('search_ph')}
            className="lg:col-span-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />
          <select
            value={filters.type}
            onChange={(e) =>
              onFiltersChange({ ...filters, type: e.target.value as 'all' | 'expense' | 'income' })
            }
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium"
          >
            <option value="all">{t('f_all_types')}</option>
            <option value="expense">{t('f_exp_only')}</option>
            <option value="income">{t('f_inc_only')}</option>
          </select>
          <select
            value={filters.categoryId}
            onChange={(e) => onFiltersChange({ ...filters, categoryId: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          >
            <option value="">{t('all_cats')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {getLocalizedCategoryName(lang, c)}
              </option>
            ))}
          </select>
          <select
            value={filters.method}
            onChange={(e) => onFiltersChange({ ...filters, method: e.target.value })}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          >
            <option value="">{t('all_methods')}</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={filters.groupBy}
            onChange={(e) =>
              onFiltersChange({ ...filters, groupBy: e.target.value as 'day' | 'week' | 'month' })
            }
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium"
          >
            <option value="day">{t('g_day')}</option>
            <option value="week">{t('g_week')}</option>
            <option value="month">{t('g_month')}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => onFiltersChange({ ...filters, startDate: e.target.value })}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <span className="text-xs text-slate-400">{t('to')}</span>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => onFiltersChange({ ...filters, endDate: e.target.value })}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <button
              type="button"
              onClick={resetFilters}
              className="px-2.5 py-1.5 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t('reset')}
            </button>
          </div>
          <div className="text-xs sm:text-sm font-semibold flex flex-wrap gap-3 font-mono-num">
            <span>
              {t('income_lbl')}:{' '}
              <span className="text-emerald-600 dark:text-emerald-400">
                {formatCurrency(incTotal, currency)}
              </span>
            </span>
            <span>
              {t('expense_lbl')}:{' '}
              <span className="text-rose-600 dark:text-rose-400">
                {formatCurrency(expTotal, currency)}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Grouped List */}
      {grouped.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-slate-400">
          {t('no_matching')}
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([key, group]) => {
            const gExp = sumAmount(group.items.filter((x) => x.kind === 'expense'));
            const gInc = sumAmount(group.items.filter((x) => x.kind === 'income'));
            return (
              <div
                key={key}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                  <span>{group.label}</span>
                  <span className="text-xs sm:text-sm font-mono-num">
                    {gInc > 0 && (
                      <span className="text-emerald-600 dark:text-emerald-400 mr-3">
                        +{formatCurrency(gInc, currency)}
                      </span>
                    )}
                    {gExp > 0 && (
                      <span className="text-rose-600 dark:text-rose-400">
                        -{formatCurrency(gExp, currency)}
                      </span>
                    )}
                  </span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {group.items.map((item) => {
                    const isInc = item.kind === 'income';
                    const cat = isInc
                      ? { id: 'inc', icon: '💰', color: '#10b981', name: item.source }
                      : getCategoryById(categories, item.categoryId);
                    const cname = isInc ? item.source : getLocalizedCategoryName(lang, cat);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item.id, item.kind)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0"
                            style={{ backgroundColor: `${cat.color}20` }}
                          >
                            {cat.icon}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate text-slate-900 dark:text-white">
                              {cname}
                              {item.kind === 'expense' && item.merchant && (
                                <span className="font-normal text-slate-500 dark:text-slate-400">
                                  {' '}
                                  · {item.merchant}
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {filters.groupBy !== 'day' ? `${formatDisplayDate(item.date)} · ` : ''}
                              {item.paymentMethod}
                              {item.notes ? ` · ${item.notes}` : ''}
                            </p>
                          </div>
                        </button>
                        <div className="flex items-center gap-3 ml-3 shrink-0">
                          <span
                            className={`font-bold text-sm sm:text-base font-mono-num ${
                              isInc
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {isInc ? '+' : '-'}
                            {formatCurrency(item.amount, currency)}
                          </span>
                          <div className="hidden sm:flex gap-1 no-print">
                            <button
                              type="button"
                              onClick={() => onEdit(item.id, item.kind)}
                              aria-label={t('edit')}
                              className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(item.id, item.kind)}
                              aria-label={t('delete')}
                              className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
