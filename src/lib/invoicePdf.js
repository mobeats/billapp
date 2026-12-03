import { jsPDF } from 'jspdf';

const VALID_CURRENCIES = ['USD', 'EUR', 'PLN', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY', 'SEK', 'NOK', 'DKK', 'CZK', 'HUF', 'RON', 'BGN', 'HRK'];

function normalizeCurrency(currency) {
  if (!currency || typeof currency !== 'string') return 'USD';
  const code = currency.trim().toUpperCase();
  if (VALID_CURRENCIES.includes(code)) return code;
  // Map common display names to ISO codes
  const nameMap = { EURO: 'EUR', '€': 'EUR', DOLLAR: 'USD', '$': 'USD', ZLOTY: 'PLN', 'ZŁ': 'PLN' };
  return nameMap[code] || 'USD';
}

export function formatCurrency(value, currency = 'USD') {
  return (Number(value) || 0).toLocaleString(undefined, { style: 'currency', currency: normalizeCurrency(currency) });
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function generateInvoicePdf(invoice, business, tr) {
  const pdf = tr?.pdf || {
    invoice: 'INVOICE', billTo: 'BILL TO', invoiceDetails: 'INVOICE DETAILS',
    issueDate: 'Issue Date:', dueDate: 'Due Date:', status: 'Status:',
    description: 'DESCRIPTION', qty: 'QTY', rate: 'RATE', amount: 'AMOUNT',
    subtotal: 'Subtotal', tax: 'Tax', total: 'Total', notes: 'NOTES',
    paymentTermsDefault: 'Payment due within 30 days.', generatedWith: 'Generated with QuickInvoice',
  };
  const statusLabels = tr?.status || { draft: 'draft', sent: 'sent', paid: 'paid' };

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 48;
  const right = pageWidth - margin;
  let y = margin;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.text(pdf.invoice, margin, y + 10);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(110);
  doc.text(`#${invoice.invoice_number}`, margin, y + 28);

  // Business info (right)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(20);
  doc.text(business?.name || (tr?.preview?.yourBusiness || 'Your Business'), right, y + 4, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(110);
  let by = y + 20;
  if (business?.address) { doc.text(business.address, right, by, { align: 'right' }); by += 13; }
  if (business?.email) { doc.text(business.email, right, by, { align: 'right' }); by += 13; }
  if (business?.phone) { doc.text(business.phone, right, by, { align: 'right' }); by += 13; }

  y += 70;

  // Bill to + dates
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(110);
  doc.text(pdf.billTo, margin, y);
  doc.text(pdf.invoiceDetails, right, y, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(20);
  doc.text(invoice.client_name || '—', margin, y + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80);
  let cy = y + 30;
  if (invoice.client_address) { doc.text(invoice.client_address, margin, cy); cy += 12; }
  if (invoice.client_email) { doc.text(invoice.client_email, margin, cy); cy += 12; }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80);
  doc.text(`${pdf.issueDate} ${formatDate(invoice.issue_date)}`, right, y + 16, { align: 'right' });
  doc.text(`${pdf.dueDate} ${formatDate(invoice.due_date)}`, right, y + 30, { align: 'right' });
  doc.text(`${pdf.status} ${(statusLabels[invoice.status] || invoice.status || 'draft').toUpperCase()}`, right, y + 44, { align: 'right' });

  y += 64;

  // Table header
  const colX = { desc: margin, qty: right - 220, rate: right - 120, amt: right };
  doc.setFillColor(245, 245, 245);
  doc.rect(margin, y, right - margin, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(60);
  doc.text(pdf.description, colX.desc + 8, y + 16);
  doc.text(pdf.qty, colX.qty, y + 16, { align: 'right' });
  doc.text(pdf.rate, colX.rate, y + 16, { align: 'right' });
  doc.text(pdf.amount, colX.amt - 8, y + 16, { align: 'right' });
  y += 24;

  // Rows
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(30);
  (invoice.line_items || []).forEach((item, i) => {
    const rowH = 26;
    if (y + rowH > doc.internal.pageSize.getHeight() - 120) {
      doc.addPage();
      y = margin;
    }
    if (i % 2 === 0) {
      doc.setFillColor(250, 250, 250);
      doc.rect(margin, y, right - margin, rowH, 'F');
    }
    doc.text(String(item.description || ''), colX.desc + 8, y + 16);
    doc.text(String(item.quantity ?? ''), colX.qty, y + 16, { align: 'right' });
    doc.text(formatCurrency(item.rate, invoice.currency), colX.rate, y + 16, { align: 'right' });
    doc.text(formatCurrency(item.amount, invoice.currency), colX.amt - 8, y + 16, { align: 'right' });
    y += rowH;
  });

  // Totals
  y += 16;
  const labelX = right - 200;
  const valueX = right - 8;
  const line = (label, value, bold = false) => {
    if (bold) { doc.setFont('helvetica', 'bold'); doc.setFontSize(11); } else { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); }
    doc.setTextColor(bold ? 20 : 80);
    doc.text(label, labelX, y, { align: 'right' });
    doc.text(value, valueX, y, { align: 'right' });
    y += bold ? 22 : 18;
  };
  line(pdf.subtotal, formatCurrency(invoice.subtotal, invoice.currency));
  if (invoice.tax_rate > 0) {
    line(`${pdf.tax} (${invoice.tax_rate}%)`, formatCurrency(invoice.tax_amount, invoice.currency));
  }
  doc.setDrawColor(220);
  doc.line(labelX, y - 6, valueX, y - 6);
  line(pdf.total, formatCurrency(invoice.total, invoice.currency), true);

  // Notes
  if (invoice.notes) {
    y += 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(110);
    doc.text(pdf.notes, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(80);
    const split = doc.splitTextToSize(invoice.notes, right - margin);
    doc.text(split, margin, y + 14);
  }

  // Footer
  const pageH = doc.internal.pageSize.getHeight();
  doc.setDrawColor(220);
  doc.line(margin, pageH - 50, right, pageH - 50);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(140);
  doc.text(business?.payment_terms || pdf.paymentTermsDefault, margin, pageH - 34);
  doc.text(pdf.generatedWith, right, pageH - 34, { align: 'right' });

  return doc;
}

export function downloadInvoicePdf(invoice, business, tr) {
  const doc = generateInvoicePdf(invoice, business, tr);
  doc.save(`Invoice-${invoice.invoice_number}.pdf`);
}