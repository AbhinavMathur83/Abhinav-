import { useMemo, useState } from 'react';
import { ChartConfiguration } from 'chart.js';
import { AlertTriangle, BellRing, Plus, Repeat } from 'lucide-react';
import {
  AppSettings,
  BudgetsMap,
  Category,
  CombinedTransaction,
  Expense,
  Income,
  PresetPeriod,
  RecurringBill,
  ViewId,
} from '../types';
import {
  filterByDateRange,
  formatCurrency,
  formatDisplayDate,
  formatVerboseDate,
  getCategoryById,
  getLocalDateStr,
  getRangeForPreset,
  parseLocalDate,
  sumAmount,
} from '../utils';
import { SHORT_MONTHS, getLocalizedCategoryName, translate } from '../i18n';
import { ChartCanvas } from './ChartCanvas';

interface DashboardViewProps {
  expenses: Expense[];
  incomes: Income[];
  categories: Category[];
  budgets: BudgetsMap;
  recurring: RecurringBill[];
  settings: AppSettings;
  onOpenAdd: (mode: 'expense' | 'income') => void;
  onSwitchView: (view: ViewId) => void;
  onJumpToCategory: (catId: string) => void;
  onOpenDetail: (id: string, kind: 'expense' | 'income') => void;
  onPostRecurring: (id: string) => void;
}

export function DashboardView({
  expenses,
  incomes,
  categories,
  budgets,
  recurring,
  settings,
  onOpenAdd,
  onSwitchView,
  onJumpToCategory,
  onOpenDetail,
  onPostRecurring,
}: DashboardViewProps) {
  const { lang, currency, theme } = settings;
  const t = (k: string) => translate(lang, k);

  const [preset, setPreset] = useState<PresetPeriod>('month');
  const [customStart, setCustomStart] = useState<string>(getLocalDateStr());
  const [customEnd, setCustomEnd] = useState<string>(getLocalDateStr());
  const [appliedStart, setAppliedStart] = useState<string>(getLocalDateStr());
  const [appliedEnd, setAppliedEnd] = useState<string>(getLocalDateStr());

  const range = useMemo(
    () => getRangeForPreset(preset, lang, appliedStart, appliedEnd),
    [preset, lang, appliedStart, appliedEnd],
  );

  const filteredExp = useMemo(
    () => filterByDateRange(expenses, range.startStr, range.endStr),
    [expenses, range.startStr, range.endStr],
  );

  const filteredInc = useMemo(
    () => filterByDateRange(incomes, range.startStr, range.endStr),
    [incomes, range.startStr, range.endStr],
  );

  const expTotal = sumAmount(filteredExp);
  const incTotal = sumAmount(filteredInc);
  const balance = incTotal - expTotal;

  const now = new Date();
  const todayStr = getLocalDateStr(now);

  const avgPerDay = useMemo(() => {
    let days = 1;
    if (preset !== 'all') {
      const capEnd =
        range.endStr > todayStr && ['month', 'quarter', 'year', 'week'].includes(preset)
          ? todayStr
          : range.endStr;
      days = Math.max(1, Math.round((parseLocalDate(capEnd).getTime() - parseLocalDate(range.startStr).getTime()) / 86400000) + 1);
    } else if (filteredExp.length > 0) {
      const ds = filteredExp.map((e) => e.date).sort();
      days = Math.max(1, Math.round((parseLocalDate(ds[ds.length - 1]).getTime() - parseLocalDate(ds[0]).getTime()) / 86400000) + 1);
    }
    return expTotal / days;
  }, [preset, range, todayStr, filteredExp, expTotal]);

  const todayExpenses = sumAmount(filterByDateRange(expenses, todayStr, todayStr));

  const monthRange = getRangeForPreset('month', lang);
  const lastMonthRange = getRangeForPreset('last_month', lang);
  const monthExpensesList = useMemo(
    () => filterByDateRange(expenses, monthRange.startStr, monthRange.endStr),
    [expenses, monthRange.startStr, monthRange.endStr],
  );
  const monthTotal = sumAmount(monthExpensesList);
  const lastMonthTotal = sumAmount(filterByDateRange(expenses, lastMonthRange.startStr, lastMonthRange.endStr));

  const monthComparePct = lastMonthTotal > 0 ? ((monthTotal - lastMonthTotal) / lastMonthTotal) * 100 : null;

  const catEntries = useMemo(() => {
    const map: Record<string, number> = {};
    filteredExp.forEach((e) => {
      map[e.categoryId] = (map[e.categoryId] || 0) + Number(e.amount);
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filteredExp]);

  const topCat = catEntries.length > 0 ? getCategoryById(categories, catEntries[0][0]) : null;
  const topCatAmt = catEntries.length > 0 ? catEntries[0][1] : 0;

  const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const budgetAlerts = useMemo(() => {
    const mCatMap: Record<string, number> = {};
    monthExpensesList.forEach((e) => {
      mCatMap[e.categoryId] = (mCatMap[e.categoryId] || 0) + Number(e.amount);
    });
    const list: Array<{ cid: string; type: 'over' | 'warn'; spent: number; limit: number; pct: number }> = [];
    Object.entries(budgets).forEach(([cid, limit]) => {
      if (!limit || limit <= 0) return;
      const spent = mCatMap[cid] || 0;
      const pct = (spent / limit) * 100;
      if (pct >= 100) list.push({ cid, type: 'over', spent, limit, pct });
      else if (pct >= 80) list.push({ cid, type: 'warn', spent, limit, pct });
    });
    return list;
  }, [budgets, monthExpensesList]);

  const dueRecurring = useMemo(
    () => recurring.filter((r) => r.lastPostedMonth !== curYM && now.getDate() >= Number(r.dayOfMonth)),
    [recurring, curYM, now],
  );

  const recentCombined = useMemo<CombinedTransaction[]>(() => {
    return [
      ...filteredExp.map((e) => ({ ...e, kind: 'expense' as const })),
      ...filteredInc.map((i) => ({ ...i, kind: 'income' as const })),
    ].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
  }, [filteredExp, filteredInc]);

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1e293b' : '#f1f5f9';
  const textColor = isDark ? '#94a3b8' : '#64748b';
  const currentYear = now.getFullYear();

  const monthlyBarConfig = useMemo<ChartConfiguration<'bar'>>(() => {
    const mExp = Array(12).fill(0) as number[];
    const mInc = Array(12).fill(0) as number[];
    expenses.forEach((e) => {
      if (e.date.startsWith(String(currentYear))) {
        mExp[Number(e.date.split('-')[1]) - 1] += Number(e.amount);
      }
    });
    incomes.forEach((i) => {
      if (i.date.startsWith(String(currentYear))) {
        mInc[Number(i.date.split('-')[1]) - 1] += Number(i.amount);
      }
    });
    return {
      type: 'bar',
      data: {
        labels: SHORT_MONTHS,
        datasets: [
          { label: t('income_lbl'), data: mInc, backgroundColor: '#10b981', borderRadius: 5 },
          { label: t('expense_lbl'), data: mExp, backgroundColor: '#f43f5e', borderRadius: 5 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: textColor, boxWidth: 12 },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: textColor } },
          y: { grid: { color: gridColor }, ticks: { color: textColor } },
        },
      },
    };
  }, [expenses, incomes, currentYear, textColor, gridColor, lang]);

  const doughnutConfig = useMemo<ChartConfiguration<'doughnut'> | null>(() => {
    if (catEntries.length === 0) return null;
    const ids = catEntries.map(([cid]) => cid);
    return {
      type: 'doughnut',
      data: {
        labels: ids.map((id) => getLocalizedCategoryName(lang, getCategoryById(categories, id))),
        datasets: [
          {
            data: catEntries.map(([, amt]) => amt),
            backgroundColor: ids.map((id) => getCategoryById(categories, id).color),
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: { legend: { display: false } },
        onClick: (_, els) => {
          if (els.length > 0) {
            onJumpToCategory(ids[els[0].index]);
          }
        },
      },
    };
  }, [catEntries, categories, lang, onJumpToCategory]);

  return (
    <section className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t('nav_dashboard')}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{range.label}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as PresetPeriod)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="today">{t('p_today')}</option>
            <option value="yesterday">{t('p_yesterday')}</option>
            <option value="week">{t('p_week')}</option>
            <option value="month">{t('p_month')}</option>
            <option value="last_month">{t('p_last_month')}</option>
            <option value="quarter">{t('p_quarter')}</option>
            <option value="year">{t('p_year')}</option>
            <option value="all">{t('p_all')}</option>
            <option value="custom">{t('p_custom')}</option>
          </select>

          <button
            type="button"
            onClick={() => onOpenAdd('income')}
            className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-sm font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('btn_plus_income')}
          </button>

          <button
            type="button"
            onClick={() => onOpenAdd('expense')}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-sm transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('btn_plus_expense')}
          </button>
        </div>
      </div>

      {/* Custom Date Range Bar */}
      {preset === 'custom' && (
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              {t('start_date')}
            </label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              {t('end_date')}
            </label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setAppliedStart(customStart);
              setAppliedEnd(customEnd);
            }}
            className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-sm font-medium cursor-pointer"
          >
            {t('apply')}
          </button>
        </div>
      )}

      {/* Alerts */}
      {(budgetAlerts.length > 0 || dueRecurring.length > 0) && (
        <div className="space-y-2.5">
          {budgetAlerts.map((a) => {
            const cat = getCategoryById(categories, a.cid);
            const isOver = a.type === 'over';
            return (
              <div
                key={a.cid}
                className={`px-4 py-3 rounded-xl border flex items-center justify-between text-xs sm:text-sm ${
                  isOver
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200'
                    : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {isOver ? <BellRing className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                  <span>
                    <strong>
                      {cat.icon} {getLocalizedCategoryName(lang, cat)}
                    </strong>{' '}
                    {isOver
                      ? `${t('budget_exceeded')}: ${formatCurrency(a.spent, currency)} / ${formatCurrency(a.limit, currency)} (${a.pct.toFixed(0)}%)`
                      : `${t('budget_near').replace('{pct}', a.pct.toFixed(0))} (${formatCurrency(a.spent, currency)} / ${formatCurrency(a.limit, currency)})`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onSwitchView('budgets')}
                  className="underline font-semibold ml-3 shrink-0 cursor-pointer"
                >
                  {t('view_btn')}
                </button>
              </div>
            );
          })}

          {dueRecurring.map((r) => (
            <div
              key={r.id}
              className="px-4 py-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 flex items-center justify-between text-xs sm:text-sm text-sky-800 dark:text-sky-200"
            >
              <div className="flex items-center gap-2.5">
                <Repeat className="w-4 h-4 shrink-0" />
                <span>
                  {t('bill_due')}: <strong>{r.title}</strong> ({formatCurrency(r.amount, currency)})
                </span>
              </div>
              <button
                type="button"
                onClick={() => onPostRecurring(r.id)}
                className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold ml-3 shrink-0 cursor-pointer"
              >
                {t('post_now')}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('kpi_income')}
            </span>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium font-mono-num">
              {filteredInc.length} {t('entries')}
            </span>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 font-mono-num">
            {formatCurrency(incTotal, currency)}
          </div>
          <p className="mt-1 text-xs text-slate-400">{range.label}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('kpi_expenses')}
            </span>
            <span className="text-xs text-rose-600 dark:text-rose-400 font-medium font-mono-num">
              {filteredExp.length} {t('txns')}
            </span>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-rose-600 dark:text-rose-400 font-mono-num">
            {formatCurrency(expTotal, currency)}
          </div>
          <p className="mt-1 text-xs text-slate-400 font-mono-num">
            {t('avg_per_day').replace('{amt}', formatCurrency(avgPerDay, currency))}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('kpi_balance')}
          </span>
          <div
            className={`mt-2 text-2xl sm:text-3xl font-bold font-mono-num ${
              balance >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(balance, currency)}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            {incTotal > 0
              ? `${t('savings_rate')}: ${((balance / incTotal) * 100).toFixed(1)}%`
              : t('add_inc_hint')}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('kpi_today')}
          </span>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-num">
            {formatCurrency(todayExpenses, currency)}
          </div>
          <p className="mt-1 text-xs text-slate-400">{formatVerboseDate(todayStr, lang)}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('kpi_month')}
          </span>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono-num">
            {formatCurrency(monthTotal, currency)}
          </div>
          <p
            className={`mt-1 text-xs font-medium font-mono-num ${
              monthComparePct === null
                ? 'text-slate-400'
                : monthComparePct > 0
                  ? 'text-rose-500'
                  : 'text-emerald-600'
            }`}
          >
            {monthComparePct === null
              ? t('no_prev_month')
              : `${monthComparePct > 0 ? '↑' : '↓'} ${Math.abs(monthComparePct).toFixed(1)}% ${t('vs_last_month')}`}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('kpi_top_cat')}
          </span>
          <div className="mt-2 text-xl font-bold truncate text-slate-900 dark:text-white">
            {topCat ? `${topCat.icon} ${getLocalizedCategoryName(lang, topCat)}` : '—'}
          </div>
          <p className="mt-1 text-xs text-slate-400 font-mono-num">
            {topCat && expTotal > 0
              ? `${formatCurrency(topCatAmt, currency)} (${((topCatAmt / expTotal) * 100).toFixed(1)}%)`
              : formatCurrency(0, currency)}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-base text-slate-900 dark:text-white">
              {t('chart_inc_vs_exp')}
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              {t('year')} {currentYear}
            </span>
          </div>
          <div className="h-64 relative">
            <ChartCanvas config={monthlyBarConfig} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col">
          <h3 className="font-semibold text-base text-slate-900 dark:text-white mb-4">
            {t('chart_cat_break')}
          </h3>
          <div className="h-52 relative flex items-center justify-center">
            {doughnutConfig ? (
              <ChartCanvas config={doughnutConfig} />
            ) : (
              <p className="text-center text-sm text-slate-400">{t('no_exp_period')}</p>
            )}
          </div>
          <p className="text-xs text-center text-slate-400 mt-2">{t('click_slice')}</p>
        </div>
      </div>

      {/* Top Categories + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-base text-slate-900 dark:text-white">
              {t('top_categories')}
            </h3>
            <button
              type="button"
              onClick={() => onSwitchView('budgets')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {t('set_budgets')}
            </button>
          </div>
          {catEntries.length > 0 ? (
            <div className="space-y-3">
              {catEntries.slice(0, 5).map(([cid, amt]) => {
                const c = getCategoryById(categories, cid);
                const pct = expTotal > 0 ? (amt / expTotal) * 100 : 0;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onJumpToCategory(cid)}
                    className="w-full text-left p-2 -mx-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                  >
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {c.icon} {getLocalizedCategoryName(lang, c)}
                      </span>
                      <span className="font-semibold font-mono-num text-slate-900 dark:text-white">
                        {formatCurrency(amt, currency)}{' '}
                        <span className="text-xs text-slate-400">({pct.toFixed(0)}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: c.color }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-center py-8 text-sm text-slate-400">{t('no_exp_period')}</p>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-base text-slate-900 dark:text-white">
              {t('recent_activity')}
            </h3>
            <button
              type="button"
              onClick={() => onSwitchView('transactions')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {t('view_all')}
            </button>
          </div>
          {recentCombined.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentCombined.slice(0, 6).map((item) => {
                if (item.kind === 'income') {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenDetail(item.id, 'income')}
                      className="w-full text-left flex items-center justify-between py-2.5 px-2 -mx-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center shrink-0">
                          💰
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate text-slate-900 dark:text-slate-100">
                            {item.source}
                          </p>
                          <p className="text-xs text-slate-400">
                            {formatDisplayDate(item.date)} · {item.paymentMethod}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold text-sm text-emerald-600 dark:text-emerald-400 font-mono-num ml-3 shrink-0">
                        +{formatCurrency(item.amount, currency)}
                      </span>
                    </button>
                  );
                }

                const c = getCategoryById(categories, item.categoryId);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenDetail(item.id, 'expense')}
                    className="w-full text-left flex items-center justify-between py-2.5 px-2 -mx-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${c.color}20` }}
                      >
                        {c.icon}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate text-slate-900 dark:text-slate-100">
                          {item.merchant || item.notes || getLocalizedCategoryName(lang, c)}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatDisplayDate(item.date)} · {item.paymentMethod}
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold text-sm text-rose-600 dark:text-rose-400 font-mono-num ml-3 shrink-0">
                      -{formatCurrency(item.amount, currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 space-y-2">
              <p className="text-sm text-slate-400">{t('no_activity')}</p>
              <button
                type="button"
                onClick={() => onOpenAdd('expense')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('add_first_exp')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
