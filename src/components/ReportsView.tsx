import { useMemo, useState } from 'react';
import { ChartConfiguration } from 'chart.js';
import { Download, Printer } from 'lucide-react';
import { AppSettings, Category, Expense, Income, PresetPeriod, ReportTab } from '../types';
import {
  downloadCSV,
  filterByDateRange,
  formatCurrency,
  formatDisplayDate,
  getCategoryById,
  getLocalDateStr,
  getRangeForPreset,
  sumAmount,
} from '../utils';
import {
  MONTH_NAMES_EN,
  SHORT_MONTHS,
  getLocalizedCategoryName,
  getLocalizedMonthName,
  translate,
} from '../i18n';
import { ChartCanvas } from './ChartCanvas';

interface ReportsViewProps {
  expenses: Expense[];
  incomes: Income[];
  categories: Category[];
  settings: AppSettings;
  onJumpToCategory: (catId: string) => void;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'warn') => void;
}

export function ReportsView({
  expenses,
  incomes,
  categories,
  settings,
  onJumpToCategory,
  onShowToast,
}: ReportsViewProps) {
  const { lang, currency, theme } = settings;
  const t = (k: string) => translate(lang, k);

  const now = new Date();
  const currentYear = now.getFullYear();

  const [activeTab, setActiveTab] = useState<ReportTab>('monthly');
  const [repMonth, setRepMonth] = useState<number>(now.getMonth() + 1);
  const [repMonthYear, setRepMonthYear] = useState<number>(currentYear);
  const [repQuarter, setRepQuarter] = useState<number>(Math.floor(now.getMonth() / 3) + 1);
  const [repQuarterYear, setRepQuarterYear] = useState<number>(currentYear);
  const [repYear, setRepYear] = useState<number>(currentYear);

  const [repCustomStart, setRepCustomStart] = useState<string>(
    `${currentYear}-${String(now.getMonth() + 1).padStart(2, '0')}-01`,
  );
  const [repCustomEnd, setRepCustomEnd] = useState<string>(getLocalDateStr(now));

  const [repCatId, setRepCatId] = useState<string>(categories[0]?.id || 'cat_grocery');
  const [repCatPeriod, setRepCatPeriod] = useState<PresetPeriod>('month');
  const [repCatStart, setRepCatStart] = useState<string>(getLocalDateStr(now));
  const [repCatEnd, setRepCatEnd] = useState<string>(getLocalDateStr(now));

  const availableYears = useMemo(() => {
    const yrs = new Set<number>([currentYear, currentYear - 1, currentYear + 1]);
    expenses.forEach((e) => {
      const y = Number(e.date.split('-')[0]);
      if (y) yrs.add(y);
    });
    return Array.from(yrs).sort((a, b) => b - a);
  }, [expenses, currentYear]);

  const reportData = useMemo(() => {
    let startStr = getLocalDateStr(now);
    let endStr = getLocalDateStr(now);
    let periodLabel = '';
    let comparisonText = '—';
    let barLabels: string[] = [];
    let barValues: number[] = [];
    let barType: 'bar' | 'line' = 'bar';
    let filtered: Expense[] = [];

    if (activeTab === 'monthly') {
      const days = new Date(repMonthYear, repMonth, 0).getDate();
      startStr = `${repMonthYear}-${String(repMonth).padStart(2, '0')}-01`;
      endStr = `${repMonthYear}-${String(repMonth).padStart(2, '0')}-${String(days).padStart(2, '0')}`;
      periodLabel = `${getLocalizedMonthName(lang, repMonth - 1)} ${repMonthYear}`;

      const pd = new Date(repMonthYear, repMonth - 2, 1);
      const pm = pd.getMonth() + 1;
      const py = pd.getFullYear();
      const pDays = new Date(py, pm, 0).getDate();
      const prevTot = sumAmount(
        filterByDateRange(
          expenses,
          `${py}-${String(pm).padStart(2, '0')}-01`,
          `${py}-${String(pm).padStart(2, '0')}-${String(pDays).padStart(2, '0')}`,
        ),
      );
      filtered = filterByDateRange(expenses, startStr, endStr);
      const curTot = sumAmount(filtered);
      comparisonText =
        prevTot > 0
          ? `${curTot >= prevTot ? '↑' : '↓'} ${Math.abs(((curTot - prevTot) / prevTot) * 100).toFixed(1)}% (${formatCurrency(prevTot, currency)})`
          : t('no_prev_month');
      barType = 'line';
      barLabels = Array.from({ length: days }, (_, i) => String(i + 1));
      barValues = Array(days).fill(0) as number[];
      filtered.forEach((e) => {
        const dIdx = Number(e.date.split('-')[2]) - 1;
        if (dIdx >= 0 && dIdx < days) barValues[dIdx] += Number(e.amount);
      });
    } else if (activeTab === 'quarterly') {
      const sm = (repQuarter - 1) * 3 + 1;
      const em = sm + 2;
      const ld = new Date(repQuarterYear, em, 0).getDate();
      startStr = `${repQuarterYear}-${String(sm).padStart(2, '0')}-01`;
      endStr = `${repQuarterYear}-${String(em).padStart(2, '0')}-${String(ld).padStart(2, '0')}`;
      periodLabel = `Q${repQuarter} ${repQuarterYear}`;
      filtered = filterByDateRange(expenses, startStr, endStr);
      barLabels = [SHORT_MONTHS[sm - 1], SHORT_MONTHS[sm], SHORT_MONTHS[em - 1]];
      barValues = [0, 0, 0];
      filtered.forEach((e) => {
        const idx = Number(e.date.split('-')[1]) - sm;
        if (idx >= 0 && idx < 3) barValues[idx] += Number(e.amount);
      });
    } else if (activeTab === 'yearly') {
      startStr = `${repYear}-01-01`;
      endStr = `${repYear}-12-31`;
      periodLabel = `${t('year')} ${repYear}`;
      filtered = filterByDateRange(expenses, startStr, endStr);
      barLabels = SHORT_MONTHS;
      barValues = Array(12).fill(0) as number[];
      filtered.forEach((e) => {
        const idx = Number(e.date.split('-')[1]) - 1;
        if (idx >= 0 && idx < 12) barValues[idx] += Number(e.amount);
      });
    } else if (activeTab === 'custom') {
      startStr = repCustomStart;
      endStr = repCustomEnd;
      if (startStr && endStr && startStr <= endStr) {
        periodLabel = `${formatDisplayDate(startStr)} – ${formatDisplayDate(endStr)}`;
        filtered = filterByDateRange(expenses, startStr, endStr);
      } else {
        periodLabel = t('invalid_dates');
        filtered = [];
      }
      const map: Record<string, number> = {};
      filtered.forEach((e) => {
        map[e.date] = (map[e.date] || 0) + Number(e.amount);
      });
      const keys = Object.keys(map).sort();
      barLabels = keys.map(formatDisplayDate);
      barValues = keys.map((k) => map[k]);
      barType = 'line';
    } else {
      const r = getRangeForPreset(repCatPeriod, lang, repCatStart, repCatEnd);
      startStr = r.startStr;
      endStr = r.endStr;
      const cat = getCategoryById(categories, repCatId);
      periodLabel = `${getLocalizedCategoryName(lang, cat)} · ${r.label}`;
      filtered = filterByDateRange(expenses, startStr, endStr).filter(
        (e) => e.categoryId === repCatId,
      );
      const map: Record<string, number> = {};
      filtered.forEach((e) => {
        map[e.date] = (map[e.date] || 0) + Number(e.amount);
      });
      const keys = Object.keys(map).sort();
      barLabels = keys.map(formatDisplayDate);
      barValues = keys.map((k) => map[k]);
    }

    const totalExp = sumAmount(filtered);
    const totalInc = sumAmount(filterByDateRange(incomes, startStr, endStr));
    const netSavings = totalInc - totalExp;

    const catMap: Record<string, number> = {};
    filtered.forEach((e) => {
      catMap[e.categoryId] = (catMap[e.categoryId] || 0) + Number(e.amount);
    });
    const catEntries = Object.entries(catMap).sort((a, b) => b[1] - a[1]);

    return {
      filtered,
      totalExp,
      totalInc,
      netSavings,
      periodLabel,
      comparisonText,
      barLabels,
      barValues,
      barType,
      catEntries,
    };
  }, [
    activeTab,
    repMonth,
    repMonthYear,
    repQuarter,
    repQuarterYear,
    repYear,
    repCustomStart,
    repCustomEnd,
    repCatId,
    repCatPeriod,
    repCatStart,
    repCatEnd,
    expenses,
    incomes,
    categories,
    lang,
    currency,
  ]);

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1e293b' : '#f1f5f9';
  const textColor = isDark ? '#94a3b8' : '#64748b';

  const barConfig = useMemo<ChartConfiguration<'bar' | 'line'>>(() => {
    const isLine = reportData.barType === 'line';
    return {
      type: reportData.barType,
      data: {
        labels: reportData.barLabels,
        datasets: [
          {
            label: t('expense_lbl'),
            data: reportData.barValues,
            backgroundColor: isLine ? 'rgba(16,185,129,0.15)' : '#10b981',
            borderColor: '#10b981',
            borderWidth: 2,
            fill: isLine,
            tension: 0.3,
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: textColor } },
          y: { grid: { color: gridColor }, ticks: { color: textColor } },
        },
      },
    };
  }, [reportData, gridColor, textColor, lang]);

  const pieConfig = useMemo<ChartConfiguration<'pie'> | null>(() => {
    if (reportData.catEntries.length === 0) return null;
    return {
      type: 'pie',
      data: {
        labels: reportData.catEntries.map(([cid]) =>
          getLocalizedCategoryName(lang, getCategoryById(categories, cid)),
        ),
        datasets: [
          {
            data: reportData.catEntries.map(([, a]) => a),
            backgroundColor: reportData.catEntries.map(
              ([cid]) => getCategoryById(categories, cid).color,
            ),
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: textColor, boxWidth: 12 },
          },
        },
      },
    };
  }, [reportData.catEntries, categories, lang, textColor]);

  const handleExportReportCSV = () => {
    if (reportData.filtered.length === 0) {
      onShowToast(t('no_data'), 'error');
      return;
    }
    downloadCSV(
      reportData.filtered.map((e) => ({ ...e, kind: 'expense' as const })),
      categories,
      lang,
      `hisabbook_report_${getLocalDateStr()}.csv`,
    );
  };

  const tabs: Array<{ id: ReportTab; label: string }> = [
    { id: 'monthly', label: t('rt_monthly') },
    { id: 'quarterly', label: t('rt_quarterly') },
    { id: 'yearly', label: t('rt_yearly') },
    { id: 'custom', label: t('rt_custom') },
    { id: 'category', label: t('rt_category') },
  ];

  const topCat =
    reportData.catEntries.length > 0
      ? getCategoryById(categories, reportData.catEntries[0][0])
      : null;

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('nav_reports')}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('rep_sub')}</p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('print_pdf')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportReportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('export_csv')}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 no-print">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-emerald-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 no-print">
        {activeTab === 'monthly' && (
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('month')}</label>
              <select
                value={repMonth}
                onChange={(e) => setRepMonth(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {MONTH_NAMES_EN.map((_, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    {getLocalizedMonthName(lang, idx)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('year')}</label>
              <select
                value={repMonthYear}
                onChange={(e) => setRepMonthYear(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {activeTab === 'quarterly' && (
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('quarter')}</label>
              <select
                value={repQuarter}
                onChange={(e) => setRepQuarter(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                <option value={1}>Q1 (Jan–Mar)</option>
                <option value={2}>Q2 (Apr–Jun)</option>
                <option value={3}>Q3 (Jul–Sep)</option>
                <option value={4}>Q4 (Oct–Dec)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('year')}</label>
              <select
                value={repQuarterYear}
                onChange={(e) => setRepQuarterYear(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {activeTab === 'yearly' && (
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('year')}</label>
              <select
                value={repYear}
                onChange={(e) => setRepYear(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {activeTab === 'custom' && (
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('start_date')}</label>
              <input
                type="date"
                value={repCustomStart}
                onChange={(e) => setRepCustomStart(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('end_date')}</label>
              <input
                type="date"
                value={repCustomEnd}
                onChange={(e) => setRepCustomEnd(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
          </div>
        )}

        {activeTab === 'category' && (
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('category')}</label>
              <select
                value={repCatId}
                onChange={(e) => setRepCatId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {getLocalizedCategoryName(lang, c)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">{t('duration')}</label>
              <select
                value={repCatPeriod}
                onChange={(e) => setRepCatPeriod(e.target.value as PresetPeriod)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              >
                <option value="today">{t('p_today')}</option>
                <option value="week">{t('p_week')}</option>
                <option value="month">{t('p_month')}</option>
                <option value="quarter">{t('p_quarter')}</option>
                <option value="year">{t('p_year')}</option>
                <option value="all">{t('p_all')}</option>
                <option value="custom">{t('rt_custom')}</option>
              </select>
            </div>
            {repCatPeriod === 'custom' && (
              <div className="flex items-end gap-2">
                <input
                  type="date"
                  value={repCatStart}
                  onChange={(e) => setRepCatStart(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
                <input
                  type="date"
                  value={repCatEnd}
                  onChange={(e) => setRepCatEnd(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print-break-inside">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('kpi_expenses')}</p>
          <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1 font-mono-num">
            {formatCurrency(reportData.totalExp, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono-num">{reportData.comparisonText}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('rep_same_inc')}</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 font-mono-num">
            {formatCurrency(reportData.totalInc, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{reportData.periodLabel}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('rep_net_sav')}</p>
          <p
            className={`text-2xl font-bold mt-1 font-mono-num ${
              reportData.netSavings >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatCurrency(reportData.netSavings, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {topCat
              ? `${getLocalizedCategoryName(lang, topCat)} (${formatCurrency(reportData.catEntries[0][1], currency)})`
              : '—'}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print-break-inside">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold text-base mb-3 text-slate-900 dark:text-white">
            {reportData.periodLabel}
          </h3>
          <div className="h-64 relative">
            <ChartCanvas config={barConfig} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold text-base mb-3 text-slate-900 dark:text-white">
            {t('chart_cat_dist')}
          </h3>
          <div className="h-64 relative flex items-center justify-center">
            {pieConfig ? (
              <ChartCanvas config={pieConfig} />
            ) : (
              <p className="text-sm text-slate-400">{t('no_data')}</p>
            )}
          </div>
        </div>
      </div>

      {/* Detailed Breakdown Table */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
        <h3 className="font-semibold text-base mb-4 text-slate-900 dark:text-white">
          {t('detailed_break')}
        </h3>
        {reportData.filtered.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">{t('no_data')}</p>
        ) : activeTab === 'category' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-2 font-medium">{t('date')}</th>
                  <th className="py-2.5 px-2 font-medium">{t('merchant')}</th>
                  <th className="py-2.5 px-2 font-medium">{t('method_short')}</th>
                  <th className="py-2.5 px-2 text-right font-medium">{t('amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {reportData.filtered.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 px-2 font-mono-num">{formatDisplayDate(e.date)}</td>
                    <td className="py-2.5 px-2">{e.merchant || e.notes || '—'}</td>
                    <td className="py-2.5 px-2">{e.paymentMethod}</td>
                    <td className="py-2.5 px-2 text-right font-semibold text-rose-600 dark:text-rose-400 font-mono-num">
                      {formatCurrency(e.amount, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-2 font-medium">{t('category')}</th>
                  <th className="py-2.5 px-2 text-right font-medium">{t('txns')}</th>
                  <th className="py-2.5 px-2 text-right font-medium">%</th>
                  <th className="py-2.5 px-2 text-right font-medium">{t('amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {reportData.catEntries.map(([cid, amt]) => {
                  const cat = getCategoryById(categories, cid);
                  const count = reportData.filtered.filter((e) => e.categoryId === cid).length;
                  const share = reportData.totalExp > 0 ? (amt / reportData.totalExp) * 100 : 0;
                  return (
                    <tr
                      key={cid}
                      onClick={() => onJumpToCategory(cid)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                    >
                      <td className="py-2.5 px-2 font-medium">
                        {cat.icon} {getLocalizedCategoryName(lang, cat)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num">{count}</td>
                      <td className="py-2.5 px-2 text-right font-mono-num">{share.toFixed(1)}%</td>
                      <td className="py-2.5 px-2 text-right font-semibold font-mono-num">
                        {formatCurrency(amt, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
