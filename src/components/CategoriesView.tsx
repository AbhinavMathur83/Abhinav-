import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { AppSettings, Category, Expense } from '../types';
import { formatCurrency, sumAmount } from '../utils';
import { getLocalizedCategoryName, translate } from '../i18n';

interface CategoriesViewProps {
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  onOpenModal: (cat?: Category) => void;
  onDeleteCategory: (id: string) => void;
  onJumpToCategory: (catId: string) => void;
}

export function CategoriesView({
  expenses,
  categories,
  settings,
  onOpenModal,
  onDeleteCategory,
  onJumpToCategory,
}: CategoriesViewProps) {
  const { lang, currency } = settings;
  const t = (k: string) => translate(lang, k);
  const totalAll = sumAmount(expenses);

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('cat_page_title')}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('cat_page_sub')}</p>
        </div>
        <button
          type="button"
          onClick={() => onOpenModal()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t('btn_add_cat').replace(/^\+\s*/, '')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((c) => {
          const list = expenses.filter((e) => e.categoryId === c.id);
          const tot = sumAmount(list);
          const pct = totalAll > 0 ? (tot / totalAll) * 100 : 0;

          return (
            <div
              key={c.id}
              className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0"
                    style={{ backgroundColor: `${c.color}25` }}
                  >
                    {c.icon}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-base truncate text-slate-900 dark:text-white">
                      {getLocalizedCategoryName(lang, c)}
                    </h3>
                    <p className="text-xs text-slate-400 font-mono-num">
                      {list.length} {t('txns')} · {pct.toFixed(1)}%
                    </p>
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenModal(c)}
                    aria-label={t('edit')}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteCategory(c.id)}
                      aria-label={t('delete')}
                      className="p-1.5 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/60 text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-1.5">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {t('total_spent')}
                  </span>
                  <span className="font-bold font-mono-num text-slate-900 dark:text-white">
                    {formatCurrency(tot, currency)}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: c.color }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => onJumpToCategory(c.id)}
                className="w-full py-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5 text-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                <span>{t('view_cat_exp')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
