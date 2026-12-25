import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

function ensureClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your .env file.'
    );
  }
}

function normalizeEvent(row) {
  const createdMonth = row.created_at ? String(row.created_at).slice(0, 7) : '';
  return {
    id: row.id,
    categoryId: row.category_id || '',
    name: row.name,
    tag: row.tag,
    day: Number(row.day),
    amt: Number(row.amount),
    c: row.color || '#111827',
    notes: row.notes || '',
    eventMonth: createdMonth,
  };
}

function buildTag(name, tag) {
  const autoTag = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 3);
  return (String(tag || '').trim() || autoTag || 'PAY')
    .toUpperCase()
    .slice(0, 4);
}

export async function fetchCalendarEvents() {
  ensureClient();
  let { data, error } = await supabase
    .from('calendar_events')
    .select('id, category_id, name, tag, day, amount, color, notes, created_at')
    .order('day', { ascending: true });

  if (
    error &&
    (error.message?.includes('category_id') || error.message?.includes('notes'))
  ) {
    const fallback = await supabase
      .from('calendar_events')
      .select('id, name, tag, day, amount, color, created_at')
      .order('day', { ascending: true });
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    throw new Error(error.message || 'Failed to load calendar events.');
  }

  return (data || []).map(normalizeEvent);
}

export async function createCalendarEvent({
  categoryId,
  name,
  tag,
  day,
  amt,
  c,
  notes,
}) {
  ensureClient();
  const trimmedName = String(name || '').trim();
  const trimmedTag = buildTag(trimmedName, tag);
  const parsedDay = Number(day);
  const parsedAmt = Number(amt);

  if (!trimmedName) throw new Error('Event name is required.');
  if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 31) {
    throw new Error('Day must be between 1 and 31.');
  }
  if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
    throw new Error('Amount must be greater than 0.');
  }

  const record = {
    category_id: categoryId || null,
    name: trimmedName,
    tag: trimmedTag,
    day: parsedDay,
    amount: Math.round(parsedAmt * 100) / 100,
    color: c || '#111827',
    notes: String(notes || '').trim(),
  };

  let { data, error } = await supabase
    .from('calendar_events')
    .insert([record])
    .select('id, category_id, name, tag, day, amount, color, notes, created_at')
    .single();

  if (
    error &&
    (error.message?.includes('category_id') || error.message?.includes('notes'))
  ) {
    const { category_id: _c, notes: _n, ...basicRecord } = record;
    const retry = await supabase
      .from('calendar_events')
      .insert([basicRecord])
      .select('id, name, tag, day, amount, color, created_at')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    throw new Error(error.message || 'Failed to add calendar event.');
  }

  return normalizeEvent(data);
}

export async function updateCalendarEvent(
  id,
  { categoryId, name, tag, day, amt, c, notes }
) {
  ensureClient();
  const trimmedName = String(name || '').trim();
  const trimmedTag = buildTag(trimmedName, tag);
  const parsedDay = Number(day);
  const parsedAmt = Number(amt);

  if (!trimmedName) throw new Error('Event name is required.');
  if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 31) {
    throw new Error('Day must be between 1 and 31.');
  }
  if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
    throw new Error('Amount must be greater than 0.');
  }

  const record = {
    category_id: categoryId || null,
    name: trimmedName,
    tag: trimmedTag,
    day: parsedDay,
    amount: Math.round(parsedAmt * 100) / 100,
    color: c || '#111827',
    notes: String(notes || '').trim(),
  };

  let { data, error } = await supabase
    .from('calendar_events')
    .update(record)
    .eq('id', id)
    .select('id, category_id, name, tag, day, amount, color, notes, created_at')
    .single();

  if (
    error &&
    (error.message?.includes('category_id') || error.message?.includes('notes'))
  ) {
    const { category_id: _c, notes: _n, ...basicRecord } = record;
    const retry = await supabase
      .from('calendar_events')
      .update(basicRecord)
      .eq('id', id)
      .select('id, name, tag, day, amount, color, created_at')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    throw new Error(error.message || 'Failed to update calendar event.');
  }

  return normalizeEvent(data);
}

export async function deleteCalendarEvent(id) {
  ensureClient();
  const { error } = await supabase.from('calendar_events').delete().eq('id', id);
  if (error) {
    throw new Error(error.message || 'Failed to delete calendar event.');
  }
}
