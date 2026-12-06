import { CheckCircle2, Plus, Repeat, Target, Trash2 } from 'lucide-react';
import { AppSettings, BudgetsMap, Category, Expense, RecurringBill } from '../types';
import { formatCurrency, getCategoryById } from '../utils';
import { getLocalizedCategoryName, getLocalizedMonthName, translate } from '../i18n';

interface BudgetsViewProps {
  expenses: Expense[];
  categories: Category[];
  budgets: BudgetsMap;
  recurring: RecurringBill[];
  settings: AppSettings;
  onUpdateBudget: (catId: string, val: string) => void;
  onOpenRecurringModal: () => void;
  onPostRecurring: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
}

export function BudgetsView({
  expenses,
  categories,
  budgets,
  recurring,
  settings,
  onUpdateBudget,
  onOpenRecurringModal,
  onPostRecurring,
  onDeleteRecurring,
}: BudgetsViewProps) {
  const { lang, currency } = settings;
  const t = (k: string) => translate(lang, k);

  const now = new Date();
  const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthLabel = `${getLocalizedMonthName(lang, now.getMonth())} ${now.getFullYear()}`;

  const monthCatSpent: Record<string, number> = {};
  expenses
    .filter((e) => e.date.startsWith(curYM))
    .forEach((e) => {
      monthCatSpent[e.categoryId] = (monthCatSpent[e.categoryId] || 0) + Number(e.amount);
    });

  const totalBudget = categories.reduce((sum, c) => sum + Number(budgets[c.id] || 0), 0);

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('budgets_title')}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('budgets_sub')}</p>
        </div>
        <button
          type="button"
          onClick={onOpenRecurringModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t('btn_add_rec').replace(/^\+\s*/, '')}</span>
        </button>
      </div>

      {/* Recurring Bills */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Repeat className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="font-semibold text-base text-slate-900 dark:text-white">
              {t('rec_bills_heading')}
            </h3>
          </div>
          <span className="text-xs text-slate-400">{monthLabel}</span>
        </div>

        {recurring.length === 0 ? (
          <p className="text-sm text-slate-400">{t('no_rec_bills')}</p>
        ) : (
          <div className="space-y-2.5">
            {recurring.map((r) => {
              const cat = getCategoryById(categories, r.categoryId);
              const posted = r.lastPostedMonth === curYM;
              return (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${cat.color}20` }}
                    >
                      {cat.icon}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">
                        {r.title}
                      </p>
                      <p className="text-xs text-slate-400">
                        {t('day_prefix')} {r.dayOfMonth} · {getLocalizedCategoryName(lang, cat)} ·{' '}
                        {r.paymentMethod}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-bold text-sm font-mono-num text-slate-900 dark:text-white">
                      {formatCurrency(r.amount, currency)}
                    </span>
                    {posted ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 text-xs font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t('posted')}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPostRecurring(r.id)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        {t('post_this_month')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteRecurring(r.id)}
                      aria-label={t('delete')}
                      className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/50 text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Budgets */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-1 shrink-0" />
            <div>
              <h3 className="font-semibold text-base text-slate-900 dark:text-white">
                {t('cat_budgets_heading')}
              </h3>
              <p className="text-xs text-slate-400">{t('cat_budgets_hint')}</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono-num">
            {t('total_budget_lbl')}: {formatCurrency(totalBudget, currency)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categories.map((c) => {
            const limit = Number(budgets[c.id] || 0);
            const spent = monthCatSpent[c.id] || 0;
            const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
            const barColor =
              limit > 0
                ? spent > limit
                  ? '#e11d48'
                  : spent >= limit * 0.8
                    ? '#f59e0b'
                    : '#10b981'
                : '#cbd5e1';

            return (
              <div
                key={c.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {c.icon} {getLocalizedCategoryName(lang, c)}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs text-slate-400">{currency}</span>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      defaultValue={limit || ''}
                      key={`${c.id}-${limit}`}
                      placeholder={t('no_budget')}
                      onBlur={(e) => {
                        const next = e.target.value;
                        if (Number(next || 0) !== limit) {
                          onUpdateBudget(c.id, next);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          (e.target as HTMLInputElement).blur();
                        }
                      }}
                      className="w-28 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-right font-mono-num"
                    />
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: barColor }}
                  />
                </div>

                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  <span>
                    {t('spent_lbl')}: <strong>{formatCurrency(spent, currency)}</strong>
                  </span>
                  <span>
                    {limit > 0 ? (
                      spent > limit ? (
                        <span className="text-rose-600 dark:text-rose-400 font-semibold">
                          {t('over_by')} {formatCurrency(spent - limit, currency)}
                        </span>
                      ) : (
                        `${t('left_lbl')}: ${formatCurrency(limit - spent, currency)}`
                      )
                    ) : (
                      t('no_budget')
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
