import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Users, Plus, Clock, CheckCircle2, ArrowRight } from 'lucide-react';
import { getProfile, listCustomers, listInvoices } from '@/lib/billappApi';
import { formatCurrency, formatDate } from '@/lib/invoicePdf';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/lib/LanguageContext';

const statusVariant = { draft: 'secondary', sent: 'default', paid: 'default' };

export default function Home() {
  const { t, lang } = useLanguage();
  const tr = t();
  const defaultCurrency = lang === 'pl' ? 'PLN' : lang === 'de' ? 'EUR' : 'USD';
  const displayCurrency = (c) => c || defaultCurrency;
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [inv, cli, prof] = await Promise.all([
          listInvoices(5),
          listCustomers(),
          getProfile(),
        ]);
        if (cancelled) return;
        setInvoices(inv);
        setClients(cli);
        setProfile(prof || null);
      } catch (err) {
        console.error('Dashboard load failed:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const totalPaid = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0);
  const totalOutstanding = invoices.filter((i) => i.status === 'sent').reduce((s, i) => s + (i.total || 0), 0);

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>;
  }

  const noProfile = !profile;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl font-semibold">{tr.home.title}</h1>
        <p className="text-muted-foreground mt-1">{tr.home.subtitle}</p>
      </div>

      {noProfile && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex items-center justify-between gap-4 py-5">
            <div>
              <p className="font-medium">{tr.home.setupProfile}</p>
              <p className="text-sm text-muted-foreground">{tr.home.setupProfileDesc}</p>
            </div>
            <Button asChild>
              <Link to="/business-profile">{tr.home.getStarted} <ArrowRight className="w-4 h-4 ml-2" /></Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{tr.home.paid}</CardTitle>
            <CheckCircle2 className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent><p className="text-2xl font-semibold">{formatCurrency(totalPaid, displayCurrency(profile?.currency))}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{tr.home.outstanding}</CardTitle>
            <Clock className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent><p className="text-2xl font-semibold">{formatCurrency(totalOutstanding, displayCurrency(profile?.currency))}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">{tr.home.clients}</CardTitle>
            <Users className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent><p className="text-2xl font-semibold">{clients.length}</p></CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="font-heading text-xl font-semibold">{tr.home.recentInvoices}</h2>
        <Button asChild variant="outline">
          <Link to="/invoices/new"><Plus className="w-4 h-4 mr-2" />{tr.home.newInvoice}</Link>
        </Button>
      </div>

      {invoices.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FileText className="w-10 h-10 text-primary mb-3" />
            <p className="font-medium">{tr.home.noInvoices}</p>
            <p className="text-sm text-muted-foreground mb-4">{tr.home.noInvoicesDesc}</p>
            <Button asChild><Link to="/invoices/new">{tr.home.createInvoice}</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {invoices.map((inv) => (
            <Link key={inv.id} to={`/invoices/${inv.id}`} className="block">
              <Card className="hover:border-foreground/20 transition-colors">
                <CardContent className="flex items-center justify-between py-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">#{inv.invoice_number}</p>
                      <p className="text-sm text-muted-foreground truncate">{inv.client_name || '—'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right hidden sm:block">
                      <p className="text-sm text-muted-foreground">{formatDate(inv.issue_date)}</p>
                    </div>
                    <p className="font-semibold w-24 text-right">{formatCurrency(inv.total, displayCurrency(inv.currency))}</p>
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
