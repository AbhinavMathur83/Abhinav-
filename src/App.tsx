import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Globe,
  LayoutDashboard,
  Moon,
  Plus,
  PlusCircle,
  Receipt,
  Settings,
  Sun,
  Tag,
  Target,
} from 'lucide-react';
import {
  AddMode,
  AppSettings,
  BudgetsMap,
  Category,
  CombinedTransaction,
  Expense,
  Income,
  RecurringBill,
  ToastMessage,
  ToastType,
  ViewId,
} from './types';
import {
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  formatCurrency,
  getCategoryById,
  loadStoredData,
  sumAmount,
} from './utils';
import { getLocalizedCategoryName, translate } from './i18n';
import { DashboardView } from './components/DashboardView';
import { AddEntryView } from './components/AddEntryView';
import { TransactionsView, TxFiltersState } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { CategoriesView } from './components/CategoriesView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import {
  CategoryModal,
  ConfirmModal,
  DetailModal,
  RecurringModal,
  ToastContainer,
} from './components/Modals';

export default function App() {
  const [initial] = useState(() => loadStoredData());

  const [expenses, setExpenses] = useState<Expense[]>(initial.expenses);
  const [incomes, setIncomes] = useState<Income[]>(initial.incomes);
  const [categories, setCategories] = useState<Category[]>(initial.categories);
  const [budgets, setBudgets] = useState<BudgetsMap>(initial.budgets);
  const [recurring, setRecurring] = useState<RecurringBill[]>(initial.recurring);
  const [settings, setSettings] = useState<AppSettings>(initial.settings);

  const [currentView, setCurrentView] = useState<ViewId>('dashboard');
  const [addMode, setAddMode] = useState<AddMode>('expense');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);

  const [txFilters, setTxFilters] = useState<TxFiltersState>({
    search: '',
    type: 'all',
    categoryId: '',
    method: '',
    groupBy: 'day',
    startDate: '',
    endDate: '',
  });

  // Modals & Toasts
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [recModalOpen, setRecModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<CombinedTransaction | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ open: false, title: '', message: '', onConfirm: () => {} });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const t = useCallback((key: string) => translate(settings.lang, key), [settings.lang]);

  // Persist to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.INCOMES, JSON.stringify(incomes));
  }, [incomes]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets));
  }, [budgets]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.RECURRING, JSON.stringify(recurring));
  }, [recurring]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    document.documentElement.lang = settings.lang;
  }, [settings]);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3000);
  }, []);

  const openConfirm = useCallback(
    (title: string, message: string, onConfirmAction: () => void) => {
      setConfirmState({
        open: true,
        title,
        message,
        onConfirm: () => {
          setConfirmState((prev) => ({ ...prev, open: false }));
          onConfirmAction();
        },
      });
    },
    [],
  );

  const switchView = useCallback((view: ViewId) => {
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const toggleLanguage = () => {
    const nextLang = settings.lang === 'en' ? 'hi' : 'en';
    setSettings((prev) => ({ ...prev, lang: nextLang }));
    showToast(nextLang === 'hi' ? 'भाषा: हिन्दी लागू की गई' : 'Language switched to English');
  };

  const toggleTheme = () => {
    setSettings((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  };

  const openAddView = (mode: AddMode = 'expense') => {
    setEditingExpense(null);
    setEditingIncome(null);
    setAddMode(mode);
    switchView('add');
  };

  const handleSaveExpense = (
    payload: Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>,
    editId: string | null,
    stayOnForm: boolean,
  ) => {
    const nowIso = new Date().toISOString();
    if (editId) {
      setExpenses((prev) =>
        prev.map((e) => (e.id === editId ? { ...e, ...payload, updatedAt: nowIso } : e)),
      );
      showToast(t('updated'));
    } else {
      const newExp: Expense = {
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ...payload,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const nextExpenses = [...expenses, newExp];
      setExpenses(nextExpenses);
      showToast(t('exp_saved'));

      // Budget alert check
      const limit = budgets[payload.categoryId];
      if (limit && limit > 0) {
        const ym = payload.date.slice(0, 7);
        const spent = sumAmount(
          nextExpenses.filter((e) => e.categoryId === payload.categoryId && e.date.startsWith(ym)),
        );
        const cname = getLocalizedCategoryName(
          settings.lang,
          getCategoryById(categories, payload.categoryId),
        );
        if (spent > limit) {
          showToast(
            `${cname} ${t('budget_exceeded')} (${formatCurrency(spent, settings.currency)} / ${formatCurrency(limit, settings.currency)})`,
            'error',
          );
        } else if (spent >= limit * 0.8) {
          showToast(
            `${cname} ${t('budget_near').replace('{pct}', ((spent / limit) * 100).toFixed(0))}`,
            'warn',
          );
        }
      }
    }

    if (!stayOnForm || editId) {
      setEditingExpense(null);
      switchView('dashboard');
    }
  };

  const handleSaveIncome = (
    payload: Omit<Income, 'id' | 'createdAt' | 'updatedAt'>,
    editId: string | null,
  ) => {
    const nowIso = new Date().toISOString();
    if (editId) {
      setIncomes((prev) =>
        prev.map((i) => (i.id === editId ? { ...i, ...payload, updatedAt: nowIso } : i)),
      );
      showToast(t('updated'));
    } else {
      const newInc: Income = {
        id: `inc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ...payload,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setIncomes((prev) => [...prev, newInc]);
      showToast(t('inc_saved'));
    }
    setEditingIncome(null);
    switchView('dashboard');
  };

  const handleEditEntry = (id: string, kind: 'expense' | 'income') => {
    setDetailItem(null);
    if (kind === 'expense') {
      const target = expenses.find((e) => e.id === id) || null;
      if (!target) return;
      setEditingIncome(null);
      setEditingExpense(target);
      setAddMode('expense');
    } else {
      const target = incomes.find((i) => i.id === id) || null;
      if (!target) return;
      setEditingExpense(null);
      setEditingIncome(target);
      setAddMode('income');
    }
    switchView('add');
  };

  const handleDeleteEntry = (id: string, kind: 'expense' | 'income') => {
    openConfirm(t('delete'), t('confirm_delete_entry'), () => {
      if (kind === 'expense') {
        setExpenses((prev) => prev.filter((e) => e.id !== id));
      } else {
        setIncomes((prev) => prev.filter((i) => i.id !== id));
      }
      setDetailItem(null);
      showToast(t('deleted'));
    });
  };

  const handleOpenDetail = (id: string, kind: 'expense' | 'income') => {
    if (kind === 'expense') {
      const found = expenses.find((e) => e.id === id);
      if (found) setDetailItem({ ...found, kind: 'expense' });
    } else {
      const found = incomes.find((i) => i.id === id);
      if (found) setDetailItem({ ...found, kind: 'income' });
    }
  };

  const handleJumpToCategory = useCallback(
    (catId: string) => {
      setTxFilters((prev) => ({
        ...prev,
        type: 'expense',
        categoryId: catId,
      }));
      switchView('transactions');
    },
    [switchView],
  );

  const handleUpdateBudget = (catId: string, val: string) => {
    const n = parseFloat(val);
    setBudgets((prev) => {
      const next = { ...prev };
      if (!n || n <= 0) delete next[catId];
      else next[catId] = n;
      return next;
    });
    showToast(t('updated'));
  };

  const handleSaveRecurring = (payload: {
    title: string;
    amount: number;
    dayOfMonth: number;
    categoryId: string;
    paymentMethod: string;
  }) => {
    setRecurring((prev) => [
      ...prev,
      {
        id: `rec_${Date.now()}`,
        ...payload,
        lastPostedMonth: '',
      },
    ]);
    setRecModalOpen(false);
    showToast(t('updated'));
  };

  const handlePostRecurring = (id: string) => {
    const r = recurring.find((item) => item.id === id);
    if (!r) return;
    const now = new Date();
    const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const dStr = `${curYM}-${String(Math.min(28, Number(r.dayOfMonth))).padStart(2, '0')}`;
    const nowIso = now.toISOString();

    setExpenses((prev) => [
      ...prev,
      {
        id: `tx_${Date.now()}_rec`,
        amount: Number(r.amount),
        categoryId: r.categoryId,
        date: dStr,
        time: '',
        paymentMethod: r.paymentMethod,
        merchant: r.title,
        notes: 'Recurring monthly bill',
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ]);
    setRecurring((prev) =>
      prev.map((item) => (item.id === id ? { ...item, lastPostedMonth: curYM } : item)),
    );
    showToast(`${r.title} ${t('posted')}`);
  };

  const handleDeleteRecurring = (id: string) => {
    setRecurring((prev) => prev.filter((item) => item.id !== id));
    showToast(t('deleted'));
  };

  const handleSaveCategory = (payload: {
    id: string | null;
    name: string;
    icon: string;
    color: string;
  }) => {
    if (payload.id) {
      setCategories((prev) =>
        prev.map((c) =>
          c.id === payload.id
            ? { ...c, name: payload.name, icon: payload.icon, color: payload.color }
            : c,
        ),
      );
    } else {
      setCategories((prev) => [
        ...prev,
        {
          id: `cat_${Date.now()}`,
          name: payload.name,
          icon: payload.icon,
          color: payload.color,
        },
      ]);
    }
    setCatModalOpen(false);
    setEditingCategory(null);
    showToast(t('updated'));
  };

  const handleDeleteCategory = (id: string) => {
    const cat = getCategoryById(categories, id);
    const fallback = categories.find((c) => c.id !== id);
    if (!fallback) return;
    openConfirm(
      t('delete'),
      t('confirm_delete_cat').replace('{name}', getLocalizedCategoryName(settings.lang, cat)),
      () => {
        setExpenses((prev) =>
          prev.map((e) => (e.categoryId === id ? { ...e, categoryId: fallback.id } : e)),
        );
        setCategories((prev) => prev.filter((c) => c.id !== id));
        showToast(t('deleted'));
      },
    );
  };

  const handleRestoreData = (payload: {
    expenses: Expense[];
    incomes: Income[];
    categories: Category[];
    budgets: BudgetsMap;
    recurring: RecurringBill[];
    settings?: Partial<AppSettings>;
  }) => {
    setExpenses(payload.expenses);
    setIncomes(payload.incomes);
    setCategories(payload.categories);
    setBudgets(payload.budgets);
    setRecurring(payload.recurring);
    if (payload.settings) {
      setSettings((prev) => ({ ...prev, ...payload.settings }));
    }
    switchView('dashboard');
  };

  const handleClearAllData = () => {
    setExpenses([]);
    setIncomes([]);
    setBudgets({});
    setRecurring([]);
    setSettings((prev) => ({ ...DEFAULT_SETTINGS, lang: prev.lang, theme: prev.theme }));
    showToast(t('deleted'));
    switchView('dashboard');
  };

  const navItems: Array<{ id: ViewId; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: t('nav_dashboard'), icon: LayoutDashboard },
    { id: 'add', label: t('nav_add'), icon: PlusCircle },
    { id: 'transactions', label: t('nav_transactions'), icon: Receipt },
    { id: 'budgets', label: t('nav_budgets'), icon: Target },
    { id: 'categories', label: t('nav_categories'), icon: Tag },
    { id: 'reports', label: t('nav_reports'), icon: BarChart3 },
    { id: 'settings', label: t('nav_settings'), icon: Settings },
  ];

  const mobileNavItems: Array<{ id: ViewId; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'dashboard', label: t('m_home'), icon: LayoutDashboard },
    { id: 'transactions', label: t('m_history'), icon: Receipt },
    { id: 'add', label: t('m_add'), icon: PlusCircle },
    { id: 'budgets', label: t('m_budgets'), icon: Target },
    { id: 'reports', label: t('m_reports'), icon: BarChart3 },
  ];

  return (
    <div className="bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 min-h-screen transition-colors duration-200 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-lg shrink-0">
            ₹
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-lg leading-tight text-slate-900 dark:text-white truncate">
              HisabBook Pro
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{t('tagline')}</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'add') {
                    setEditingExpense(null);
                    setEditingIncome(null);
                  }
                  switchView(item.id);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 hover:opacity-90 transition cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>{settings.lang === 'hi' ? 'हिं → EN' : 'EN → हिं'}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer whitespace-nowrap"
            >
              {settings.theme === 'dark' ? (
                <>
                  <Moon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('dark_lbl')}</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('light_lbl')}</span>
                </>
              )}
            </button>
          </div>
          <p className="text-xs text-center text-slate-400 truncate">
            {settings.name || 'Personal Account'}
          </p>
        </div>
      </aside>

      {/* Mobile Header */}
      <header
        id="mobile-header"
        className="md:hidden fixed top-0 inset-x-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 z-30 px-4 py-2.5 flex items-center justify-between"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
            ₹
          </div>
          <span className="font-bold text-base leading-none truncate">HisabBook Pro</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-xs font-bold cursor-pointer"
          >
            {settings.lang === 'hi' ? 'EN' : 'हिं'}
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t('toggle_theme')}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 cursor-pointer"
          >
            {settings.theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => openAddView('expense')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('m_add')}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 pt-16 pb-24 md:pt-6 md:pb-10 px-4 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
        {currentView === 'dashboard' && (
          <DashboardView
            expenses={expenses}
            incomes={incomes}
            categories={categories}
            budgets={budgets}
            recurring={recurring}
            settings={settings}
            onOpenAdd={openAddView}
            onSwitchView={switchView}
            onJumpToCategory={handleJumpToCategory}
            onOpenDetail={handleOpenDetail}
            onPostRecurring={handlePostRecurring}
          />
        )}

        {currentView === 'add' && (
          <AddEntryView
            mode={addMode}
            onModeChange={setAddMode}
            categories={categories}
            settings={settings}
            editingExpense={editingExpense}
            editingIncome={editingIncome}
            onSaveExpense={handleSaveExpense}
            onSaveIncome={handleSaveIncome}
            onCancelEdit={() => {
              setEditingExpense(null);
              setEditingIncome(null);
              switchView('transactions');
            }}
          />
        )}

        {currentView === 'transactions' && (
          <TransactionsView
            expenses={expenses}
            incomes={incomes}
            categories={categories}
            settings={settings}
            filters={txFilters}
            onFiltersChange={setTxFilters}
            onOpenAdd={() => openAddView('expense')}
            onOpenDetail={handleOpenDetail}
            onEdit={handleEditEntry}
            onDelete={handleDeleteEntry}
            onShowToast={showToast}
          />
        )}

        {currentView === 'budgets' && (
          <BudgetsView
            expenses={expenses}
            categories={categories}
            budgets={budgets}
            recurring={recurring}
            settings={settings}
            onUpdateBudget={handleUpdateBudget}
            onOpenRecurringModal={() => setRecModalOpen(true)}
            onPostRecurring={handlePostRecurring}
            onDeleteRecurring={handleDeleteRecurring}
          />
        )}

        {currentView === 'categories' && (
          <CategoriesView
            expenses={expenses}
            categories={categories}
            settings={settings}
            onOpenModal={(cat) => {
              setEditingCategory(cat || null);
              setCatModalOpen(true);
            }}
            onDeleteCategory={handleDeleteCategory}
            onJumpToCategory={handleJumpToCategory}
          />
        )}

        {currentView === 'reports' && (
          <ReportsView
            expenses={expenses}
            incomes={incomes}
            categories={categories}
            settings={settings}
            onJumpToCategory={handleJumpToCategory}
            onShowToast={showToast}
          />
        )}

        {currentView === 'settings' && (
          <SettingsView
            expenses={expenses}
            incomes={incomes}
            categories={categories}
            budgets={budgets}
            recurring={recurring}
            settings={settings}
            onUpdateSettings={setSettings}
            onToggleTheme={toggleTheme}
            onRestoreData={handleRestoreData}
            onConfirm={openConfirm}
            onClearAllData={handleClearAllData}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        id="mobile-bottom-nav"
        className="md:hidden fixed bottom-0 inset-x-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 z-30 grid grid-cols-5 py-1.5 px-1"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const active = currentView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'add') openAddView('expense');
                else switchView(item.id);
              }}
              className={`flex flex-col items-center py-1 text-[11px] font-medium cursor-pointer ${
                active || item.id === 'add'
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Toasts */}
      <CategoryModal
        open={catModalOpen}
        editingCategory={editingCategory}
        settings={settings}
        onClose={() => {
          setCatModalOpen(false);
          setEditingCategory(null);
        }}
        onSave={handleSaveCategory}
      />

      <RecurringModal
        open={recModalOpen}
        categories={categories}
        settings={settings}
        onClose={() => setRecModalOpen(false)}
        onSave={handleSaveRecurring}
      />

      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        settings={settings}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmState.onConfirm}
      />

      <DetailModal
        item={detailItem}
        categories={categories}
        settings={settings}
        onClose={() => setDetailItem(null)}
        onEdit={handleEditEntry}
        onDelete={handleDeleteEntry}
      />

      <ToastContainer toasts={toasts} />
    </div>
  );
}
