import React, { useEffect, useState } from 'react';
import { getProfile, saveProfile as persistProfile, uploadBusinessLogo, deleteMyBillappData } from '@/lib/billappApi';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Upload, Loader2, Trash2 } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';

export default function BusinessProfile() {
  const { t, lang } = useLanguage();
  const tr = t();
  const { toast } = useToast();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    name: '', logo_url: '', address: '', email: '', phone: '', tax_rate: 0, country: 'DE', currency: 'EUR', payment_terms: '',
  });

  useEffect(() => {
    (async () => {
      try {
        const savedProfile = await getProfile();
        if (savedProfile) {
          setProfile(savedProfile);
          setForm((current) => ({ ...current, ...savedProfile }));
        }
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line
  }, []);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const logo_url = await uploadBusinessLogo(file);
      setForm((f) => ({ ...f, logo_url }));
    } catch {
      toast({ title: tr.business.uploadFailed, variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!form.name) { toast({ title: tr.business.businessNameRequired, variant: 'destructive' }); return; }
    setSaving(true);
    try {
      const saved = await persistProfile({ ...form, tax_rate: Number(form.tax_rate) || 0 });
      setProfile(saved);
      toast({ title: tr.business.profileSaved });
    } catch {
      toast({ title: tr.business.saveFailed, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const deleteData = async () => {
    setDeleting(true);
    try {
      await deleteMyBillappData();
      setProfile(null);
      setForm({ name: '', logo_url: '', address: '', email: '', phone: '', tax_rate: 0, country: 'DE', currency: 'EUR', payment_terms: '' });
      toast({ title: tr.dangerZone.deleted });
    } catch {
      toast({ title: tr.dangerZone.deleteFailed, variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" /></div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-heading text-3xl font-semibold">{tr.business.title}</h1>
        <p className="text-muted-foreground mt-1">{tr.business.subtitle}</p>
      </div>

      <Card>
        <CardContent className="space-y-5 py-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-lg border-2 border-dashed border-border flex items-center justify-center overflow-hidden bg-muted">
              {form.logo_url ? (
                <img src={form.logo_url} alt="logo" className="w-full h-full object-contain" />
              ) : (
                <Upload className="w-5 h-5 text-muted-foreground" />
              )}
            </div>
            <div>
              <Label htmlFor="logo" className="cursor-pointer">
                <span className="inline-flex items-center px-3 py-2 rounded-md border text-sm hover:bg-accent">
                  {uploading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                  {uploading ? tr.business.uploading : tr.business.uploadLogo}
                </span>
              </Label>
              <Input id="logo" type="file" accept="image/*" className="hidden" onChange={handleUpload} />
              <p className="text-xs text-muted-foreground mt-1">{tr.business.logoHint}</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">{tr.business.businessName}</Label>
            <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={tr.business.businessNamePlaceholder} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">{tr.business.address}</Label>
            <Textarea id="address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder={tr.business.addressPlaceholder} rows={2} />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="email">{tr.business.email}</Label>
              <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder={tr.business.emailPlaceholder} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">{tr.business.phone}</Label>
              <Input id="phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder={tr.business.phonePlaceholder} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="country">Land</Label>
              <Select value={form.country} onValueChange={(country) => setForm((current) => ({ ...current, country, currency: country === 'PL' ? 'PLN' : country === 'DE' ? 'EUR' : country === 'US' ? 'USD' : current.currency }))}>
                <SelectTrigger id="country"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="DE">Deutschland</SelectItem>
                  <SelectItem value="PL">Polen</SelectItem>
                  <SelectItem value="US">{lang === 'de' ? 'Vereinigte Staaten' : lang === 'pl' ? 'Stany Zjednoczone' : 'United States'}</SelectItem>
                  <SelectItem value="OTHER">{lang === 'de' ? 'Sonstiges' : lang === 'pl' ? 'Inny' : 'Other'}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tax_rate">{tr.business.defaultTaxRate}</Label>
              <Input id="tax_rate" type="number" min="0" step="any" value={form.tax_rate} onChange={(e) => setForm({ ...form, tax_rate: e.target.value })} />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="currency">{tr.business.currency}</Label>
              <Select value={form.currency} onValueChange={(v) => setForm({ ...form, currency: v })}>
                <SelectTrigger id="currency"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="EUR">EUR — €</SelectItem>
                  <SelectItem value="USD">USD — $</SelectItem>
                  <SelectItem value="PLN">PLN — zł</SelectItem>
                  <SelectItem value="GBP">GBP — £</SelectItem>
                  <SelectItem value="CHF">CHF — Fr</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="payment_terms">{tr.business.paymentTerms}</Label>
            <Input id="payment_terms" value={form.payment_terms} onChange={(e) => setForm({ ...form, payment_terms: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving}>
          {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          {tr.business.saveProfile}
        </Button>
      </div>

      <Card className="border-destructive/40">
        <CardContent className="py-6 space-y-4">
          <div>
            <h2 className="font-heading text-lg font-semibold text-destructive">{tr.dangerZone.title}</h2>
            <p className="text-sm text-muted-foreground mt-1">{tr.dangerZone.description}</p>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" disabled={deleting}>
                {deleting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
                {deleting ? tr.dangerZone.deleting : tr.dangerZone.deleteData}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{tr.dangerZone.confirmTitle}</AlertDialogTitle>
                <AlertDialogDescription>{tr.dangerZone.confirmDesc}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting}>{tr.dangerZone.cancel}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => { e.preventDefault(); deleteData(); }}
                  disabled={deleting}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleting ? tr.dangerZone.deleting : tr.dangerZone.confirm}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
