import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listInvoices } from '@/lib/billappApi';
import { formatCurrency, formatDate } from '@/lib/invoicePdf';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FileText, Plus, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useLanguage } from '@/lib/LanguageContext';

const statusVariant = { draft: 'secondary', sent: 'default', paid: 'default' };

export default function Invoices() {
  const { t } = useLanguage();
  const tr = t();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    (async () => {
      try {
        setInvoices(await listInvoices(200));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = invoices.filter((i) => {
    if (filter !== 'all' && i.status !== filter) return false;
    if (!query) return true;
    const q = query.toLowerCase();
    return (i.invoice_number || '').toLowerCase().includes(q) || (i.client_name || '').toLowerCase().includes(q);
  });

  const filterLabels = { all: tr.invoices.all, draft: tr.status.draft, sent: tr.status.sent, paid: tr.status.paid };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-3xl font-semibold">{tr.invoices.title}</h1>
          <p className="text-muted-foreground mt-1">{tr.invoices.subtitle}</p>
        </div>
        <Button asChild><Link to="/invoices/new"><Plus className="w-4 h-4 mr-2" />{tr.invoices.newInvoice}</Link></Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input className="pl-9" placeholder={tr.invoices.searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="flex gap-1 rounded-lg border bg-card p-1">
          {['all', 'draft', 'sent', 'paid'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium capitalize transition-colors ${filter === f ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'}`}
            >
              {filterLabels[f]}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FileText className="w-10 h-10 text-muted-foreground mb-3" />
            <p className="font-medium">{tr.invoices.noResults}</p>
            <p className="text-sm text-muted-foreground mb-4">{tr.invoices.noResultsDesc}</p>
            <Button asChild><Link to="/invoices/new"><Plus className="w-4 h-4 mr-2" />{tr.invoices.newInvoice}</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((inv) => (
            <Link key={inv.id} to={`/invoices/${inv.id}`}>
              <Card className="hover:border-foreground/20 transition-colors">
                <CardContent className="flex items-center justify-between py-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">#{inv.invoice_number}</p>
                      <p className="text-sm text-muted-foreground truncate">{inv.client_name || '—'} · {formatDate(inv.issue_date)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <p className="font-semibold w-24 text-right">{formatCurrency(inv.total, inv.currency)}</p>
                    <Badge variant={statusVariant[inv.status] || 'secondary'} className="w-16 justify-center capitalize">{tr.status[inv.status]}</Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
