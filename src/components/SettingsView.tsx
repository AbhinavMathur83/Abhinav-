import { ChangeEvent, useEffect, useState } from 'react';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { Cloud, Download, HardDrive, Trash2 } from 'lucide-react';
import {
  AppSettings,
  BudgetsMap,
  Category,
  CombinedTransaction,
  CurrencySymbol,
  Expense,
  Income,
  Language,
  RecurringBill,
} from '../types';
import { downloadCSV, getLocalDateStr, triggerDownload } from '../utils';
import { translate } from '../i18n';

interface SettingsViewProps {
  expenses: Expense[];
  incomes: Income[];
  categories: Category[];
  budgets: BudgetsMap;
  recurring: RecurringBill[];
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onToggleTheme: () => void;
  onRestoreData: (payload: {
    expenses: Expense[];
    incomes: Income[];
    categories: Category[];
    budgets: BudgetsMap;
    recurring: RecurringBill[];
    settings?: Partial<AppSettings>;
  }) => void;
  onConfirm: (title: string, message: string, onConfirmAction: () => void) => void;
  onClearAllData: () => void;
  onShowToast: (msg: string, type?: 'success' | 'error' | 'warn') => void;
}

export function SettingsView({
  expenses,
  incomes,
  categories,
  budgets,
  recurring,
  settings,
  onUpdateSettings,
  onToggleTheme,
  onRestoreData,
  onConfirm,
  onClearAllData,
  onShowToast,
}: SettingsViewProps) {
  const { lang } = settings;
  const t = (k: string) => translate(lang, k);

  const [name, setName] = useState(settings.name);
  const [selectedLang, setSelectedLang] = useState<Language>(settings.lang);
  const [currency, setCurrency] = useState<CurrencySymbol>(settings.currency);
  const [sbUrl, setSbUrl] = useState(settings.sbUrl);
  const [sbKey, setSbKey] = useState(settings.sbKey);

  const [sbClient, setSbClient] = useState<SupabaseClient | null>(null);
  const [sbUser, setSbUser] = useState<User | null>(null);
  const [sbStatus, setSbStatus] = useState<string>(t('sb_offline'));
  const [sbEmail, setSbEmail] = useState('');
  const [sbPassword, setSbPassword] = useState('');

  useEffect(() => {
    setName(settings.name);
    setSelectedLang(settings.lang);
    setCurrency(settings.currency);
    setSbUrl(settings.sbUrl);
    setSbKey(settings.sbKey);
  }, [settings]);

  const initSupabase = async (url: string, key: string) => {
    if (!url || !key) {
      setSbClient(null);
      setSbUser(null);
      setSbStatus(t('sb_offline'));
      return;
    }
    try {
      const client = createClient(url, key);
      setSbClient(client);
      const { data } = await client.auth.getUser();
      const user = data?.user || null;
      setSbUser(user);
      setSbStatus(user ? t('sb_cloud_connected') : t('sb_login_req'));
    } catch {
      setSbClient(null);
      setSbUser(null);
      setSbStatus(t('sb_config_err'));
    }
  };

  useEffect(() => {
    void initSupabase(settings.sbUrl, settings.sbKey);
  }, [settings.sbUrl, settings.sbKey, settings.lang]);

  const handleSavePrefs = () => {
    onUpdateSettings({
      ...settings,
      name: name.trim() || 'Personal Account',
      lang: selectedLang,
      currency,
    });
    onShowToast(translate(selectedLang, 'pref_saved'));
  };

  const handleConnectSupabase = async () => {
    const nextUrl = sbUrl.trim();
    const nextKey = sbKey.trim();
    onUpdateSettings({ ...settings, sbUrl: nextUrl, sbKey: nextKey });
    await initSupabase(nextUrl, nextKey);
    if (nextUrl && nextKey) onShowToast(t('sb_connected'));
  };

  const handleSbLogin = async () => {
    if (!sbClient) return;
    const { error } = await sbClient.auth.signInWithPassword({
      email: sbEmail.trim(),
      password: sbPassword,
    });
    if (error) {
      onShowToast(error.message, 'error');
      return;
    }
    onShowToast('Logged in!');
    await initSupabase(sbUrl, sbKey);
  };

  const handleSbSignup = async () => {
    if (!sbClient) return;
    const { error } = await sbClient.auth.signUp({
      email: sbEmail.trim(),
      password: sbPassword,
    });
    if (error) {
      onShowToast(error.message, 'error');
      return;
    }
    onShowToast('Account created!');
    await initSupabase(sbUrl, sbKey);
  };

  const handleSbLogout = async () => {
    if (!sbClient) return;
    await sbClient.auth.signOut();
    setSbUser(null);
    setSbStatus(t('sb_login_req'));
  };

  const handlePushCloud = async () => {
    if (!sbClient || !sbUser) return;
    const { error } = await sbClient.from('hisabbook_vault').upsert({
      user_id: sbUser.id,
      data: {
        expenses,
        incomes,
        categories,
        budgets,
        recurring,
        settings: {
          name: settings.name,
          currency: settings.currency,
          lang: settings.lang,
        },
      },
      updated_at: new Date().toISOString(),
    });
    onShowToast(error ? 'Sync failed.' : 'Cloud sync push complete!', error ? 'error' : 'success');
  };

  const handlePullCloud = async () => {
    if (!sbClient || !sbUser) return;
    const { data, error } = await sbClient
      .from('hisabbook_vault')
      .select('data')
      .eq('user_id', sbUser.id)
      .single();
    if (error || !data) {
      onShowToast('No cloud backup found.', 'error');
      return;
    }
    const d = data.data as {
      expenses?: Expense[];
      incomes?: Income[];
      categories?: Category[];
      budgets?: BudgetsMap;
      recurring?: RecurringBill[];
      settings?: Partial<AppSettings>;
    };
    onRestoreData({
      expenses: d.expenses || [],
      incomes: d.incomes || [],
      categories: d.categories && d.categories.length > 0 ? d.categories : categories,
      budgets: d.budgets || {},
      recurring: d.recurring || [],
      settings: d.settings,
    });
    onShowToast('Pulled from cloud!');
  };

  const handleExportAllCSV = () => {
    const all: CombinedTransaction[] = [
      ...expenses.map((e) => ({ ...e, kind: 'expense' as const })),
      ...incomes.map((i) => ({ ...i, kind: 'income' as const })),
    ];
    if (all.length === 0) {
      onShowToast(t('no_data'), 'error');
      return;
    }
    downloadCSV(all, categories, lang, `hisabbook_all_${getLocalDateStr()}.csv`);
  };

  const handleBackupJSON = () => {
    const payload = {
      app: 'HisabBook',
      version: 2,
      exportedAt: new Date().toISOString(),
      settings: {
        name: settings.name,
        currency: settings.currency,
        theme: settings.theme,
        lang: settings.lang,
      },
      categories,
      expenses,
      incomes,
      budgets,
      recurring,
    };
    triggerDownload(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      `hisabbook_backup_${getLocalDateStr()}.json`,
    );
    onShowToast(t('backup_downloaded'));
  };

  const handleRestoreFile = (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const d = JSON.parse(String(e.target?.result || '')) as {
          expenses?: Expense[];
          incomes?: Income[];
          categories?: Category[];
          budgets?: BudgetsMap;
          recurring?: RecurringBill[];
          settings?: Partial<AppSettings>;
        };
        if (!Array.isArray(d.expenses) || !Array.isArray(d.categories)) {
          throw new Error('Invalid');
        }
        const parsedExpenses = d.expenses;
        const parsedCategories = d.categories;
        onConfirm(
          t('confirm'),
          t('confirm_restore').replace('{count}', String(parsedExpenses.length)),
          () => {
            onRestoreData({
              expenses: parsedExpenses,
              incomes: d.incomes || [],
              categories: parsedCategories,
              budgets: d.budgets || {},
              recurring: d.recurring || [],
              settings: d.settings,
            });
            onShowToast(t('restored_ok'));
          },
        );
      } catch {
        onShowToast(t('invalid_file'), 'error');
      } finally {
        ev.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <section className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{t('nav_settings')}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('set_sub')}</p>
      </div>

      {/* Preferences */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <h3 className="font-semibold text-base text-slate-900 dark:text-white">
          {t('profile_pref')}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">{t('your_name')}</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">{t('language')}</label>
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value as Language)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">{t('currency')}</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencySymbol)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            >
              <option value="₹">INR (₹)</option>
              <option value="$">USD ($)</option>
              <option value="€">EUR (€)</option>
              <option value="£">GBP (£)</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div>
            <p className="text-sm font-medium">{t('theme_mode')}</p>
            <p className="text-xs text-slate-400">{t('theme_hint')}</p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-medium cursor-pointer"
          >
            {t('toggle_theme')}
          </button>
        </div>

        <button
          type="button"
          onClick={handleSavePrefs}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
        >
          {t('save_pref')}
        </button>
      </div>

      {/* Supabase Cloud Sync */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-1 shrink-0" />
            <div>
              <h3 className="font-semibold text-base text-slate-900 dark:text-white">
                {t('cloud_sync')}
              </h3>
              <p className="text-xs text-slate-400">{t('cloud_sub')}</p>
            </div>
          </div>
          <span
            className={`text-xs font-medium ${
              sbUser
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {sbStatus}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Supabase Project URL
            </label>
            <input
              type="url"
              value={sbUrl}
              onChange={(e) => setSbUrl(e.target.value)}
              placeholder="https://xyz.supabase.co"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Supabase Anon Key
            </label>
            <input
              type="password"
              value={sbKey}
              onChange={(e) => setSbKey(e.target.value)}
              placeholder="eyJhbGci..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleConnectSupabase}
          className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:opacity-90 text-white text-xs font-semibold cursor-pointer"
        >
          {t('connect_sb')}
        </button>

        {sbClient && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            {!sbUser ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="email"
                    value={sbEmail}
                    onChange={(e) => setSbEmail(e.target.value)}
                    placeholder="Email"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                  <input
                    type="password"
                    value={sbPassword}
                    onChange={(e) => setSbPassword(e.target.value)}
                    placeholder="Password"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleSbLogin}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t('login')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSbSignup}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    {t('signup')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm">
                  {t('signed_in_as')}: <strong>{sbUser.email}</strong>
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handlePushCloud}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t('push_cloud')}
                  </button>
                  <button
                    type="button"
                    onClick={handlePullCloud}
                    className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t('pull_cloud')}
                  </button>
                  <button
                    type="button"
                    onClick={handleSbLogout}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    {t('logout')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Local Backup & Restore */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <h3 className="font-semibold text-base text-slate-900 dark:text-white">
          {t('local_backup')}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleExportAllCSV}
            className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition cursor-pointer"
          >
            <div className="font-semibold text-sm flex items-center gap-2">
              <Download className="w-4 h-4 text-emerald-600" />
              <span>{t('exp_all_csv')}</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">{t('exp_all_csv_sub')}</div>
          </button>

          <button
            type="button"
            onClick={handleBackupJSON}
            className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition cursor-pointer"
          >
            <div className="font-semibold text-sm flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-emerald-600" />
              <span>{t('bkp_json')}</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5">{t('bkp_json_sub')}</div>
          </button>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">{t('restore_lbl')}</label>
          <input
            type="file"
            accept=".json"
            onChange={handleRestoreFile}
            className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 dark:file:bg-emerald-950/60 dark:file:text-emerald-300 cursor-pointer"
          />
        </div>
      </div>

      {/* Danger Zone */}
      <div className="bg-rose-50/70 dark:bg-rose-950/20 p-6 rounded-2xl border border-rose-200 dark:border-rose-900/50 space-y-3">
        <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400">
          <Trash2 className="w-4 h-4" />
          <h3 className="font-semibold text-base">{t('danger_zone')}</h3>
        </div>
        <p className="text-xs text-rose-600 dark:text-rose-300">{t('clear_warn')}</p>
        <button
          type="button"
          onClick={() => onConfirm(t('danger_zone'), t('clear_warn'), onClearAllData)}
          className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
        >
          {t('clear_btn')}
        </button>
      </div>
    </section>
  );
}
