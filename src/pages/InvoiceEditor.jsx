import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getProfile, listCustomers, listInvoices, getInvoice, saveInvoice } from '@/lib/billappApi';
import { formatCurrency } from '@/lib/invoicePdf';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import LineItemsEditor from '@/components/LineItemsEditor';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';

export default function InvoiceEditor() {
  const { t } = useLanguage();
  const tr = t();
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const isEdit = Boolean(id);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [clients, setClients] = useState([]);
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    invoice_number: '', status: 'draft', issue_date: new Date().toISOString().slice(0, 10),
    due_date: '', client_name: '', client_email: '', client_address: '',
    line_items: [{ description: '', quantity: 1, rate: 0, amount: 0 }],
    tax_rate: 0, notes: '', currency: 'EUR', customer_id: '',
  });

  useEffect(() => {
    (async () => {
      try {
        const [cli, profList] = await Promise.all([
          listCustomers(),
          getProfile(),
        ]);
        setClients(cli);
        const prof = profList || null;
        setProfile(prof);
        if (!isEdit) {
          const count = await listInvoices(1000);
          const nextNum = `INV-${String(count.length + 1).padStart(4, '0')}`;
          setForm((f) => ({
            ...f,
            invoice_number: nextNum,
            tax_rate: prof?.tax_rate || 0,
            currency: prof?.currency || 'EUR',
          }));
        }
      } finally {
        if (isEdit) {
          // load existing
        } else {
          setLoading(false);
        }
      }
    })();
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      try {
        const inv = await getInvoice(id);
        setForm({
          invoice_number: inv.invoice_number,
          status: inv.status,
          issue_date: inv.issue_date || '',
          due_date: inv.due_date || '',
          client_name: inv.client_name || '',
          client_email: inv.client_email || '',
          client_address: inv.client_address || '',
          line_items: inv.line_items?.length ? inv.line_items : [{ description: '', quantity: 1, rate: 0, amount: 0 }],
          tax_rate: inv.tax_rate || 0,
          notes: inv.notes || '',
          currency: inv.currency || 'EUR',
          customer_id: inv.customer_id || '',
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [id, isEdit]);

  const currency = form.currency || profile?.currency || 'EUR';

  const totals = useMemo(() => {
    const subtotal = (form.line_items || []).reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const taxAmount = subtotal * ((Number(form.tax_rate) || 0) / 100);
    const total = subtotal + taxAmount;
    return { subtotal, taxAmount, total };
  }, [form.line_items, form.tax_rate]);

  const selectClient = (clientId) => {
    const c = clients.find((x) => x.id === clientId);
    if (c) {
      setForm((f) => ({ ...f, customer_id: c.id, client_name: c.name, client_email: c.email || '', client_address: c.address || '' }));
    }
  };

  const save = async () => {
    if (!form.invoice_number) { toast({ title: tr.editor.invoiceNumberRequired, variant: 'destructive' }); return; }
    setSaving(true);
    try {
      const payload = { ...form, tax_rate: Number(form.tax_rate) || 0, currency };
      const saved = await saveInvoice(isEdit ? id : null, payload, totals, profile);
      toast({ title: tr.editor.invoiceSaved });
      navigate(`/invoices/${saved.id}`);
    } catch {
      toast({ title: tr.editor.saveFailed, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="w-5 h-5" /></Button>
          <div>
            <h1 className="font-heading text-2xl font-semibold">{isEdit ? tr.editor.editInvoice : tr.editor.newInvoice}</h1>
            <p className="text-sm text-muted-foreground">{tr.editor.subtitle}</p>
          </div>
        </div>
        <Button onClick={save} disabled={saving}>
          {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          {tr.editor.saveInvoice}
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">{tr.editor.client}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {clients.length > 0 && (
                <div className="space-y-2">
                  <Label>{tr.editor.chooseClient}</Label>
                    <Select value={form.customer_id || undefined} onValueChange={selectClient}>
                    <SelectTrigger><SelectValue placeholder={tr.editor.selectClient} /></SelectTrigger>
                    <SelectContent>
                      {clients.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="client_name">{tr.editor.clientName}</Label>
                  <Input id="client_name" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="client_email">{tr.editor.clientEmail}</Label>
                  <Input id="client_email" type="email" value={form.client_email} onChange={(e) => setForm({ ...form, client_email: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="client_address">{tr.editor.clientAddress}</Label>
                <Textarea id="client_address" value={form.client_address} onChange={(e) => setForm({ ...form, client_address: e.target.value })} rows={2} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">{tr.editor.lineItems}</CardTitle></CardHeader>
            <CardContent>
              <LineItemsEditor items={form.line_items} onChange={(line_items) => setForm({ ...form, line_items })} currency={currency} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">{tr.editor.notes}</CardTitle></CardHeader>
            <CardContent>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={tr.editor.notesPlaceholder} rows={3} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">{tr.editor.details}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="invoice_number">{tr.editor.invoiceNumber}</Label>
                <Input id="invoice_number" value={form.invoice_number} onChange={(e) => setForm({ ...form, invoice_number: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">{tr.editor.status}</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger id="status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">{tr.status.draft}</SelectItem>
                    <SelectItem value="sent">{tr.status.sent}</SelectItem>
                    <SelectItem value="paid">{tr.status.paid}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="issue_date">{tr.editor.issueDate}</Label>
                <Input id="issue_date" type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="due_date">{tr.editor.dueDate}</Label>
                <Input id="due_date" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tax_rate">{tr.editor.taxRate}</Label>
                <Input id="tax_rate" type="number" min="0" step="any" value={form.tax_rate} onChange={(e) => setForm({ ...form, tax_rate: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="currency">{tr.business.currency}</Label>
                <Select value={form.currency || profile?.currency || 'EUR'} onValueChange={(currency) => setForm({ ...form, currency })}>
                  <SelectTrigger id="currency"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EUR">EUR — €</SelectItem>
                    <SelectItem value="PLN">PLN — zł</SelectItem>
                    <SelectItem value="USD">USD — $</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">{tr.editor.summary}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{tr.editor.subtotal}</span>
                <span className="font-medium">{formatCurrency(totals.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{tr.editor.tax} ({form.tax_rate || 0}%)</span>
                <span className="font-medium">{formatCurrency(totals.taxAmount, currency)}</span>
              </div>
              <div className="border-t pt-3 flex justify-between">
                <span className="font-medium">{tr.editor.total}</span>
                <span className="font-semibold text-lg">{formatCurrency(totals.total, currency)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
