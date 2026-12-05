import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { deleteInvoice, getInvoice, getProfile } from '@/lib/billappApi';
import { formatCurrency, formatDate, downloadInvoicePdf } from '@/lib/invoicePdf';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Download, Pencil, Trash2, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useLanguage } from '@/lib/LanguageContext';

const statusVariant = { draft: 'secondary', sent: 'default', paid: 'default' };

export default function InvoicePreview() {
  const { t } = useLanguage();
  const tr = t();
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [invoice, setInvoice] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const inv = await getInvoice(id);
        setInvoice(inv);
        const prof = await getProfile();
        setProfile(prof || null);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleDownload = () => {
    setDownloading(true);
    try {
      downloadInvoicePdf(invoice, profile, tr);
    } finally {
      setTimeout(() => setDownloading(false), 500);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteInvoice(id);
      toast({ title: tr.preview.invoiceDeleted });
      navigate('/invoices');
    } catch {
      toast({ title: tr.editor.saveFailed, variant: 'destructive' });
    }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" /></div>;
  if (!invoice) return <p className="text-muted-foreground">{tr.preview.invoiceNotFound}</p>;

  const currency = invoice.currency || 'USD';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}><ArrowLeft className="w-5 h-5" /></Button>
          <div>
            <h1 className="font-heading text-2xl font-semibold">{tr.preview.invoice} #{invoice.invoice_number}</h1>
            <Badge variant={statusVariant[invoice.status] || 'secondary'} className="capitalize mt-1">{tr.status[invoice.status]}</Badge>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to={`/invoices/${id}/edit`}><Pencil className="w-4 h-4 mr-2" />{tr.preview.edit}</Link>
          </Button>
          <Button variant="outline" onClick={handleDelete}><Trash2 className="w-4 h-4 mr-2 text-destructive" />{tr.preview.delete}</Button>
          <Button onClick={handleDownload} disabled={downloading}>
            {downloading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            {tr.preview.downloadPdf}
          </Button>
        </div>
      </div>

      <Card className="max-w-3xl mx-auto">
        <CardContent className="py-10 px-8 md:px-12">
          {/* Header */}
          <div className="flex justify-between items-start mb-10">
            <div>
              <h2 className="font-heading text-3xl font-bold tracking-tight">{tr.pdf.invoice}</h2>
              <p className="text-muted-foreground mt-1">#{invoice.invoice_number}</p>
            </div>
            <div className="text-right">
              {profile?.logo_url && <img src={profile.logo_url} alt="logo" className="h-12 mb-2 ml-auto object-contain" />}
              <p className="font-semibold">{profile?.name || tr.preview.yourBusiness}</p>
              {profile?.address && <p className="text-sm text-muted-foreground whitespace-pre-line">{profile.address}</p>}
              {profile?.email && <p className="text-sm text-muted-foreground">{profile.email}</p>}
              {profile?.phone && <p className="text-sm text-muted-foreground">{profile.phone}</p>}
            </div>
          </div>

          {/* Bill to + dates */}
          <div className="flex justify-between gap-8 mb-10 flex-wrap">
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">{tr.preview.billTo}</p>
              <p className="font-medium">{invoice.client_name || '—'}</p>
              {invoice.client_address && <p className="text-sm text-muted-foreground whitespace-pre-line">{invoice.client_address}</p>}
              {invoice.client_email && <p className="text-sm text-muted-foreground">{invoice.client_email}</p>}
            </div>
            <div className="text-right">
              <div className="space-y-1">
                <p className="text-sm"><span className="text-muted-foreground">{tr.preview.issueDate} </span>{formatDate(invoice.issue_date)}</p>
                <p className="text-sm"><span className="text-muted-foreground">{tr.preview.dueDate} </span>{formatDate(invoice.due_date)}</p>
                <p className="text-sm"><span className="text-muted-foreground">{tr.preview.status} </span><span className="capitalize">{tr.status[invoice.status]}</span></p>
              </div>
            </div>
          </div>

          {/* Items table */}
          <div className="border rounded-lg overflow-hidden mb-6">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left font-medium px-4 py-3">{tr.preview.description}</th>
                  <th className="text-right font-medium px-4 py-3 w-20">{tr.preview.qty}</th>
                  <th className="text-right font-medium px-4 py-3 w-28">{tr.preview.rate}</th>
                  <th className="text-right font-medium px-4 py-3 w-32">{tr.preview.amount}</th>
                </tr>
              </thead>
              <tbody>
                {(invoice.line_items || []).map((item, i) => (
                  <tr key={i} className="border-t">
                    <td className="px-4 py-3">{item.description || '—'}</td>
                    <td className="px-4 py-3 text-right">{item.quantity}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(item.rate, currency)}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatCurrency(item.amount, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex justify-end mb-8">
            <div className="w-full max-w-xs space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{tr.preview.subtotal}</span>
                <span>{formatCurrency(invoice.subtotal, currency)}</span>
              </div>
              {invoice.tax_rate > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">{tr.preview.tax} ({invoice.tax_rate}%)</span>
                  <span>{formatCurrency(invoice.tax_amount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-2 font-semibold text-lg">
                <span>{tr.preview.total}</span>
                <span>{formatCurrency(invoice.total, currency)}</span>
              </div>
            </div>
          </div>

          {/* Notes */}
          {invoice.notes && (
            <div className="border-t pt-6">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">{tr.preview.notes}</p>
              <p className="text-sm text-muted-foreground whitespace-pre-line">{invoice.notes}</p>
            </div>
          )}

          {/* Footer */}
          <div className="border-t pt-6 mt-8">
            <p className="text-sm text-muted-foreground">{profile?.payment_terms || tr.pdf.paymentTermsDefault}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
