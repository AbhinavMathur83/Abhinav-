import {
  AppSettings,
  BudgetsMap,
  Category,
  CombinedTransaction,
  CurrencySymbol,
  Expense,
  Income,
  Language,
  PresetPeriod,
  RecurringBill,
} from './types';
import { DEFAULT_CATEGORIES, SHORT_MONTHS, getLocalizedCategoryName, getLocalizedMonthName, translate } from './i18n';

export const STORAGE_KEYS = {
  EXPENSES: 'hisabbook_expenses_v1',
  INCOMES: 'hisabbook_incomes_v1',
  CATEGORIES: 'hisabbook_categories_v1',
  BUDGETS: 'hisabbook_budgets_v1',
  RECURRING: 'hisabbook_recurring_v1',
  SETTINGS: 'hisabbook_settings_v1',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  name: 'Personal Account',
  currency: '₹',
  theme: 'light',
  lang: 'en',
  sbUrl: '',
  sbKey: '',
};

export function loadStoredData(): {
  expenses: Expense[];
  incomes: Income[];
  categories: Category[];
  budgets: BudgetsMap;
  recurring: RecurringBill[];
  settings: AppSettings;
} {
  try {
    const expenses = JSON.parse(localStorage.getItem(STORAGE_KEYS.EXPENSES) || '[]') as Expense[];
    const incomes = JSON.parse(localStorage.getItem(STORAGE_KEYS.INCOMES) || '[]') as Income[];
    const budgets = JSON.parse(localStorage.getItem(STORAGE_KEYS.BUDGETS) || '{}') as BudgetsMap;
    const recurring = JSON.parse(localStorage.getItem(STORAGE_KEYS.RECURRING) || '[]') as RecurringBill[];
    const rawCats = JSON.parse(localStorage.getItem(STORAGE_KEYS.CATEGORIES) || 'null') as Category[] | null;
    const categories = Array.isArray(rawCats) && rawCats.length > 0 ? rawCats : structuredClone(DEFAULT_CATEGORIES);
    if (!Array.isArray(rawCats) || rawCats.length === 0) {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
    }
    const rawSettings = JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS) || '{}') as Partial<AppSettings>;
    const settings: AppSettings = { ...DEFAULT_SETTINGS, ...rawSettings };
    return { expenses, incomes, categories, budgets, recurring, settings };
  } catch {
    return {
      expenses: [],
      incomes: [],
      categories: structuredClone(DEFAULT_CATEGORIES),
      budgets: {},
      recurring: [],
      settings: { ...DEFAULT_SETTINGS },
    };
  }
}

export function getLocalDateStr(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseLocalDate(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDisplayDate(str: string): string {
  if (!str) return '';
  const [y, m, d] = str.split('-');
  return `${d}/${m}/${y}`;
}

export function formatVerboseDate(str: string, lang: Language): string {
  if (!str) return '';
  const d = parseLocalDate(str);
  const loc = lang === 'hi' ? 'hi-IN' : 'en-IN';
  return `${String(d.getDate()).padStart(2, '0')} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()} · ${d.toLocaleDateString(loc, { weekday: 'long' })}`;
}

export function formatCurrency(val: number, currency: CurrencySymbol): string {
  const num = Number(val) || 0;
  const abs = Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${num < 0 ? '-' : ''}${currency}${abs}`;
}

export function sumAmount(list: Array<{ amount: number }>): number {
  return list.reduce((acc, item) => acc + Number(item.amount || 0), 0);
}

export function filterByDateRange<T extends { date: string }>(list: T[], startStr: string, endStr: string): T[] {
  return list.filter((item) => item.date >= startStr && item.date <= endStr);
}

export function getCategoryById(categories: Category[], id: string): Category {
  return (
    categories.find((c) => c.id === id) || {
      id: 'cat_other',
      name: 'Other Expenses',
      icon: '📦',
      color: '#94a3b8',
    }
  );
}

export function getRangeForPreset(
  preset: PresetPeriod,
  lang: Language,
  customStart?: string,
  customEnd?: string,
): { startStr: string; endStr: string; label: string } {
  const now = new Date();
  const todayStr = getLocalDateStr(now);
  let startStr = todayStr;
  let endStr = todayStr;
  let label = translate(lang, 'p_today');

  if (preset === 'yesterday') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    startStr = endStr = getLocalDateStr(y);
    label = translate(lang, 'p_yesterday');
  } else if (preset === 'week') {
    const d = new Date(now);
    d.setDate(d.getDate() - (d.getDay() === 0 ? 6 : d.getDay() - 1));
    startStr = getLocalDateStr(d);
    label = translate(lang, 'p_week');
  } else if (preset === 'month') {
    startStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    endStr = getLocalDateStr(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    label = `${getLocalizedMonthName(lang, now.getMonth())} ${now.getFullYear()}`;
  } else if (preset === 'last_month') {
    const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    startStr = getLocalDateStr(lm);
    endStr = getLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 0));
    label = `${getLocalizedMonthName(lang, lm.getMonth())} ${lm.getFullYear()}`;
  } else if (preset === 'quarter') {
    const q = Math.floor(now.getMonth() / 3);
    startStr = getLocalDateStr(new Date(now.getFullYear(), q * 3, 1));
    endStr = getLocalDateStr(new Date(now.getFullYear(), q * 3 + 3, 0));
    label = `Q${q + 1} ${now.getFullYear()}`;
  } else if (preset === 'year') {
    startStr = `${now.getFullYear()}-01-01`;
    endStr = `${now.getFullYear()}-12-31`;
    label = `${translate(lang, 'year')} ${now.getFullYear()}`;
  } else if (preset === 'all') {
    startStr = '1900-01-01';
    endStr = '2999-12-31';
    label = translate(lang, 'p_all');
  } else if (preset === 'custom') {
    startStr = customStart || todayStr;
    endStr = customEnd || todayStr;
    label = `${formatDisplayDate(startStr)} – ${formatDisplayDate(endStr)}`;
  }

  return { startStr, endStr, label };
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadCSV(
  rows: CombinedTransaction[],
  categories: Category[],
  lang: Language,
  filename: string,
): void {
  const headers = ['Type', 'Date', 'Time', 'Category/Source', 'Amount', 'Payment Method', 'Merchant', 'Notes'];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    headers.join(','),
    ...rows.map((x) =>
      [
        x.kind === 'income' ? 'Income' : 'Expense',
        formatDisplayDate(x.date),
        x.kind === 'expense' ? x.time || '' : '',
        x.kind === 'income'
          ? x.source
          : getLocalizedCategoryName(lang, getCategoryById(categories, x.categoryId)),
        Number(x.amount).toFixed(2),
        x.paymentMethod || '',
        x.kind === 'expense' ? x.merchant || '' : '',
        x.notes || '',
      ]
        .map(esc)
        .join(','),
    ),
  ];
  triggerDownload(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' }), filename);
}
