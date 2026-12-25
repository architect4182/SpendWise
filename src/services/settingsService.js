import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

const DEFAULT_SETTINGS = {
  currency: 'INR',
  theme: 'light',
  autoSalary: {
    enabled: false,
    amount: '35000',
    categoryId: '',
  },
};

function ensureClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env file.'
    );
  }
}

export async function fetchSettings() {
  ensureClient();
  const { data, error } = await supabase
    .from('app_settings')
    .select(
      'currency, theme, auto_salary_enabled, auto_salary_amount, auto_salary_category_id'
    )
    .eq('id', 'default')
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Failed to load settings.');
  }

  if (!data) return DEFAULT_SETTINGS;

  return {
    currency: data.currency || 'INR',
    theme: data.theme === 'dark' ? 'dark' : 'light',
    autoSalary: {
      enabled: Boolean(data.auto_salary_enabled),
      amount: String(data.auto_salary_amount ?? '35000'),
      categoryId: data.auto_salary_category_id || '',
    },
  };
}

export async function saveSettings({ currency, theme, autoSalary }) {
  ensureClient();
  const parsedAmount = Number(autoSalary.amount);
  const safeAmount =
    Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0;

  const { error } = await supabase.from('app_settings').upsert(
    {
      id: 'default',
      currency: currency || 'INR',
      theme: theme === 'dark' ? 'dark' : 'light',
      auto_salary_enabled: Boolean(autoSalary.enabled),
      auto_salary_amount: Math.round(safeAmount * 100) / 100,
      auto_salary_category_id: autoSalary.categoryId || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(error.message || 'Failed to save settings.');
  }
}
