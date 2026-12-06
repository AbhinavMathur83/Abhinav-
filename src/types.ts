export type Language = 'en' | 'hi';
export type ThemeMode = 'light' | 'dark';
export type CurrencySymbol = '₹' | '$' | '€' | '£';

export type ViewId =
  | 'dashboard'
  | 'add'
  | 'transactions'
  | 'budgets'
  | 'categories'
  | 'reports'
  | 'settings';

export type AddMode = 'expense' | 'income';
export type ReportTab = 'monthly' | 'quarterly' | 'yearly' | 'custom' | 'category';
export type PresetPeriod =
  | 'today'
  | 'yesterday'
  | 'week'
  | 'month'
  | 'last_month'
  | 'quarter'
  | 'year'
  | 'all'
  | 'custom';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface Expense {
  id: string;
  amount: number;
  categoryId: string;
  date: string;
  time?: string;
  paymentMethod: string;
  merchant?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Income {
  id: string;
  amount: number;
  source: string;
  date: string;
  paymentMethod: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecurringBill {
  id: string;
  title: string;
  amount: number;
  dayOfMonth: number;
  categoryId: string;
  paymentMethod: string;
  lastPostedMonth: string;
}

export type BudgetsMap = Record<string, number>;

export interface AppSettings {
  name: string;
  currency: CurrencySymbol;
  theme: ThemeMode;
  lang: Language;
  sbUrl: string;
  sbKey: string;
}

export type CombinedTransaction =
  | (Expense & { kind: 'expense' })
  | (Income & { kind: 'income' });

export type ToastType = 'success' | 'error' | 'warn';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}
