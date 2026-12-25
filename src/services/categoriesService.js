import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

const DEFAULT_COLORS = {
  EXPENSE: '#64748B',
  INCOME: '#15803D',
};

function ensureClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env file.'
    );
  }
}

export async function fetchCategories() {
  ensureClient();
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, type, color')
    .order('name', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Failed to load categories.');
  }

  return data || [];
}

export async function createCategory({ name, type, color }) {
  ensureClient();
  const trimmedName = String(name || '').trim();
  if (!trimmedName) {
    throw new Error('Category name is required.');
  }
  if (type !== 'INCOME' && type !== 'EXPENSE') {
    throw new Error('Category type must be INCOME or EXPENSE.');
  }

  const { data, error } = await supabase
    .from('categories')
    .insert([
      {
        name: trimmedName,
        type,
        color: color || DEFAULT_COLORS[type],
      },
    ])
    .select('id, name, type, color')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`Category "${trimmedName}" already exists for ${type.toLowerCase()}.`);
    }
    throw new Error(error.message || 'Failed to create category.');
  }

  return data;
}

export async function deleteCategory(id) {
  ensureClient();
  const { error } = await supabase.from('categories').delete().eq('id', id);

  if (error) {
    if (error.code === '23503') {
      throw new Error('Cannot delete a category that is used by existing transactions.');
    }
    throw new Error(error.message || 'Failed to delete category.');
  }
}
