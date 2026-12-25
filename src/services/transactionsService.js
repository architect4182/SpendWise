import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

function ensureClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env file.'
    );
  }
}

function normalizeTransaction(row) {
  return {
    id: row.id,
    categoryId: row.category_id,
    cat: row.categories?.name || 'Other',
    categoryColor: row.categories?.color || '#64748B',
    title: row.title,
    amount: Number(row.amount),
    type: row.type,
    date: row.transaction_date,
    notes: row.notes || '',
    createdAt: row.created_at,
  };
}

function validateTransactionInput(payload) {
  const title = String(payload.title || '').trim();
  const amount = Number(payload.amount);
  const type = payload.type;
  const date = payload.date;
  const categoryId = payload.categoryId;

  if (!title) {
    throw new Error('Title is required.');
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Amount must be greater than 0.');
  }
  if (type !== 'INCOME' && type !== 'EXPENSE') {
    throw new Error('Transaction type must be INCOME or EXPENSE.');
  }
  if (!categoryId) {
    throw new Error('Category is required.');
  }
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('A valid date is required.');
  }

  return {
    category_id: categoryId,
    title,
    amount: Math.round(amount * 100) / 100,
    type,
    transaction_date: date,
    notes: String(payload.notes || '').trim(),
  };
}

export async function fetchTransactions() {
  ensureClient();
  const { data, error } = await supabase
    .from('transactions')
    .select(
      'id, category_id, title, amount, type, transaction_date, notes, created_at, categories(id, name, type, color)'
    )
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Failed to load transactions.');
  }

  return (data || []).map(normalizeTransaction);
}

export async function createTransaction(payload) {
  ensureClient();
  const record = validateTransactionInput(payload);

  const { data, error } = await supabase
    .from('transactions')
    .insert([record])
    .select(
      'id, category_id, title, amount, type, transaction_date, notes, created_at, categories(id, name, type, color)'
    )
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to save transaction.');
  }

  return normalizeTransaction(data);
}

export async function updateTransaction(id, payload) {
  ensureClient();
  const record = validateTransactionInput(payload);

  const { data, error } = await supabase
    .from('transactions')
    .update(record)
    .eq('id', id)
    .select(
      'id, category_id, title, amount, type, transaction_date, notes, created_at, categories(id, name, type, color)'
    )
    .single();

  if (error) {
    throw new Error(error.message || 'Failed to update transaction.');
  }

  return normalizeTransaction(data);
}

export async function deleteTransaction(id) {
  ensureClient();
  const { error } = await supabase.from('transactions').delete().eq('id', id);

  if (error) {
    throw new Error(error.message || 'Failed to delete transaction.');
  }
}

export async function clearAllTransactions() {
  ensureClient();
  const { error } = await supabase
    .from('transactions')
    .delete()
    .not('id', 'is', null);

  if (error) {
    throw new Error(error.message || 'Failed to clear transactions.');
  }
}
