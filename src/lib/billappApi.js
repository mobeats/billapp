import { requireSupabase } from '@/lib/supabaseClient';

const client = () => requireSupabase();
const throwIfError = ({ data, error }) => {
  if (error) throw error;
  return data;
};

function profileFromDb(row) {
  if (!row) return null;
  return { ...row, name: row.name || row.company_name || '', address: row.address || row.seller_address || '' };
}

export async function getProfile() {
  const { data: { user }, error: authError } = await client().auth.getUser();
  if (authError) throw authError;
  if (!user) return null;
  const { data, error } = await client().from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (error) throw error;
  return profileFromDb(data);
}

export async function saveProfile(form) {
  const { data: { user }, error: authError } = await client().auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('Bitte melde dich erneut an.');
  const row = {
    id: user.id,
    name: form.name,
    company_name: form.name,
    logo_url: form.logo_url || null,
    address: form.address || null,
    seller_address: form.address || null,
    email: form.email || null,
    phone: form.phone || null,
    tax_rate: Number(form.tax_rate) || 0,
    currency: form.currency || 'EUR',
    country: form.country || 'DE',
    payment_terms: form.payment_terms || null,
  };
  const { data, error } = await client().from('profiles').upsert(row).select().single();
  if (error) throw error;
  return profileFromDb(data);
}

export async function listCustomers() {
  const { data, error } = await client().from('customers').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return data;
}

export async function saveCustomer(form, id) {
  const { data: { user }, error: authError } = await client().auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('Bitte melde dich erneut an.');
  const row = { name: form.name.trim(), email: form.email || null, address: form.address || null, phone: form.phone || null };
  const query = id
    ? client().from('customers').update(row).eq('id', id)
    : client().from('customers').insert({ ...row, user_id: user.id });
  const { data, error } = await query.select().single();
  if (error) throw error;
  return data;
}

export async function deleteCustomer(id) {
  const { error } = await client().from('customers').delete().eq('id', id);
  if (error) throw error;
}

export async function listInvoices(limit = 200) {
  const { data, error } = await client().from('invoices').select('*').order('created_at', { ascending: false }).limit(limit);
  if (error) throw error;
  return data.map(invoiceFromDb);
}

export async function getInvoice(id) {
  const { data, error } = await client().from('invoices').select('*').eq('id', id).single();
  if (error) throw error;
  return invoiceFromDb(data);
}

function invoiceFromDb(row) {
  if (!row) return null;
  return {
    ...row,
    invoice_number: row.invoice_number || row.number,
    issue_date: row.issue_date || row.date,
    client_name: row.client_name || row.customer,
    client_address: row.client_address || row.customer_address,
    subtotal: Number(row.subtotal ?? row.net ?? 0),
    tax_rate: Number(row.tax_rate ?? row.vat ?? 0),
    tax_amount: Number(row.tax_amount ?? row.vat_amount ?? 0),
    total: Number(row.total ?? row.gross ?? 0),
    line_items: Array.isArray(row.line_items) ? row.line_items : [],
  };
}

export async function saveInvoice(id, form, totals, profile) {
  const { data: { user }, error: authError } = await client().auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('Bitte melde dich erneut an.');
  const row = {
    user_id: user.id,
    number: form.invoice_number,
    invoice_number: form.invoice_number,
    date: form.issue_date,
    issue_date: form.issue_date,
    due_date: form.due_date || null,
    seller: profile?.name || profile?.company_name || null,
    seller_address: profile?.address || profile?.seller_address || null,
    customer_id: form.customer_id || null,
    customer: form.client_name || '',
    customer_address: form.client_address || null,
    client_name: form.client_name || '',
    client_email: form.client_email || null,
    client_address: form.client_address || null,
    notes: form.notes || null,
    status: form.status || 'draft',
    vat: Number(form.tax_rate) || 0,
    tax_rate: Number(form.tax_rate) || 0,
    net: totals.subtotal,
    subtotal: totals.subtotal,
    vat_amount: totals.taxAmount,
    tax_amount: totals.taxAmount,
    gross: totals.total,
    total: totals.total,
    currency: form.currency || profile?.currency || 'EUR',
    line_items: form.line_items.map((item) => ({
      description: item.description || '',
      quantity: Number(item.quantity) || 0,
      rate: Number(item.rate) || 0,
      amount: Number(item.amount) || 0,
    })),
  };
  const query = id
    ? client().from('invoices').update(row).eq('id', id)
    : client().from('invoices').insert(row);
  const { data, error } = await query.select().single();
  if (error) throw error;

  // Keep the prepared normalized table synchronized while the UI reads the
  // JSON line_items field for backwards-compatible editing and PDF output.
  const { error: clearError } = await client().from('invoice_items').delete().eq('invoice_id', data.id);
  if (clearError) throw clearError;
  const items = row.line_items.map((item) => ({
    invoice_id: data.id,
    description: item.description,
    quantity: item.quantity,
    unit_price: item.rate,
    line_net: item.amount,
  }));
  if (items.length) {
    const { error: itemsError } = await client().from('invoice_items').insert(items);
    if (itemsError) throw itemsError;
  }
  return invoiceFromDb(data);
}

export async function deleteInvoice(id) {
  const { error } = await client().from('invoices').delete().eq('id', id);
  if (error) throw error;
}

export async function deleteMyBillappData() {
  const { data: { user }, error: authError } = await client().auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('Bitte melde dich erneut an.');
  const { error: invoiceError } = await client().from('invoices').delete().eq('user_id', user.id);
  if (invoiceError) throw invoiceError;
  const { error: customerError } = await client().from('customers').delete().eq('user_id', user.id);
  if (customerError) throw customerError;
  const { error: profileError } = await client().from('profiles').delete().eq('id', user.id);
  if (profileError) throw profileError;
}

export async function uploadBusinessLogo(file) {
  const { data: { user }, error: authError } = await client().auth.getUser();
  if (authError) throw authError;
  if (!user) throw new Error('Bitte melde dich erneut an.');
  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await client().storage.from('business-logos').upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return client().storage.from('business-logos').getPublicUrl(data.path).data.publicUrl;
}
