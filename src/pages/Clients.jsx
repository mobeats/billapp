import React, { useEffect, useState } from 'react';
import { deleteCustomer, listCustomers, saveCustomer } from '@/lib/billappApi';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Pencil, Trash2, Mail, Phone, Loader2, Users } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';

const empty = { name: '', email: '', address: '', phone: '' };

export default function Clients() {
  const { t } = useLanguage();
  const tr = t();
  const { toast } = useToast();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setClients(await listCustomers());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (c) => { setEditing(c); setForm({ name: c.name, email: c.email, address: c.address, phone: c.phone }); setOpen(true); };

  const save = async () => {
    if (!form.name) { toast({ title: tr.clients.nameRequired, variant: 'destructive' }); return; }
    setSaving(true);
    try {
      if (editing) {
        await saveCustomer(form, editing.id);
      } else {
        await saveCustomer(form);
      }
      setOpen(false);
      await load();
      toast({ title: editing ? tr.clients.clientUpdated : tr.clients.clientAdded });
    } catch {
      toast({ title: tr.clients.saveFailed, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c) => {
    try {
      await deleteCustomer(c.id);
      await load();
      toast({ title: tr.clients.clientRemoved });
    } catch {
      toast({ title: tr.clients.saveFailed, variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-3xl font-semibold">{tr.clients.title}</h1>
          <p className="text-muted-foreground mt-1">{tr.clients.subtitle}</p>
        </div>
        <Button onClick={openNew}><Plus className="w-4 h-4 mr-2" />{tr.clients.addClient}</Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-muted border-t-foreground rounded-full animate-spin" /></div>
      ) : clients.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Users className="w-10 h-10 text-muted-foreground mb-3" />
            <p className="font-medium">{tr.clients.noClients}</p>
            <p className="text-sm text-muted-foreground mb-4">{tr.clients.noClientsDesc}</p>
            <Button onClick={openNew}><Plus className="w-4 h-4 mr-2" />{tr.clients.addClient}</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {clients.map((c) => (
            <Card key={c.id} className="group">
              <CardContent className="py-5 space-y-2">
                <div className="flex items-start justify-between">
                  <p className="font-medium">{c.name}</p>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Pencil className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => remove(c)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </div>
                </div>
                {c.email && <p className="text-sm text-muted-foreground flex items-center gap-2"><Mail className="w-3.5 h-3.5" />{c.email}</p>}
                {c.phone && <p className="text-sm text-muted-foreground flex items-center gap-2"><Phone className="w-3.5 h-3.5" />{c.phone}</p>}
                {c.address && <p className="text-sm text-muted-foreground whitespace-pre-line">{c.address}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? tr.clients.editClient : tr.clients.newClient}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="cname">{tr.clients.name}</Label>
              <Input id="cname" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={tr.clients.namePlaceholder} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cemail">{tr.clients.email}</Label>
              <Input id="cemail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder={tr.clients.emailPlaceholder} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cphone">{tr.clients.phone}</Label>
              <Input id="cphone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="caddress">{tr.clients.address}</Label>
              <Textarea id="caddress" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{tr.clients.cancel}</Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editing ? tr.clients.saveChanges : tr.clients.addClient}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
