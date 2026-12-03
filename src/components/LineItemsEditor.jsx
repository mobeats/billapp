import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/LanguageContext';

export default function LineItemsEditor({ items, onChange, currency = 'USD' }) {
  const { t } = useLanguage();
  const tr = t();

  const update = (index, field, value) => {
    const next = [...items];
    next[index] = { ...next[index], [field]: value };
    next[index].amount = (Number(next[index].quantity) || 0) * (Number(next[index].rate) || 0);
    onChange(next);
  };

  const addRow = () => {
    onChange([...items, { description: '', quantity: 1, rate: 0, amount: 0 }]);
  };

  const removeRow = (index) => {
    onChange(items.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-3">
      <div className="hidden sm:grid grid-cols-12 gap-3 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">
        <div className="col-span-6">{tr.lineItems.description}</div>
        <div className="col-span-2 text-right">{tr.lineItems.qty}</div>
        <div className="col-span-2 text-right">{tr.lineItems.rate}</div>
        <div className="col-span-2 text-right">{tr.lineItems.amount}</div>
      </div>
      {items.map((item, i) => (
        <div key={i} className="grid grid-cols-12 gap-3 items-center">
          <Input
            className="col-span-12 sm:col-span-6"
            placeholder={tr.lineItems.itemPlaceholder}
            value={item.description}
            onChange={(e) => update(i, 'description', e.target.value)}
          />
          <Input
            className="col-span-4 sm:col-span-2 text-right"
            type="number"
            min="0"
            step="any"
            value={item.quantity}
            onChange={(e) => update(i, 'quantity', e.target.value)}
          />
          <Input
            className="col-span-4 sm:col-span-2 text-right"
            type="number"
            min="0"
            step="any"
            value={item.rate}
            onChange={(e) => update(i, 'rate', e.target.value)}
          />
          <div className="col-span-3 sm:col-span-2 text-right text-sm font-medium py-2">
            {(item.amount || 0).toLocaleString(undefined, { style: 'currency', currency })}
          </div>
          <div className="col-span-1 flex justify-end">
            <Button variant="ghost" size="icon" type="button" onClick={() => removeRow(i)}>
              <Trash2 className="w-4 h-4 text-muted-foreground" />
            </Button>
          </div>
        </div>
      ))}
      <Button variant="outline" type="button" onClick={addRow} className="w-full border-dashed">
        <Plus className="w-4 h-4 mr-2" />
        {tr.lineItems.addLineItem}
      </Button>
    </div>
  );
}