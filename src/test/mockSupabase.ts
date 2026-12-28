/**
 * Supabase-Mock für die Rechnungs-UI-Tests (src/InvoiceManager.test.tsx).
 *
 * Einzel- und Listenabfragen werden an einer zentralen Stelle unterschieden:
 * ist eine Abfrage eine Einzelabfrage (voller Detail-Select mit
 * subtotal/tax_amount/customer_address/client_email ODER Filter auf die
 * Primärschlüssel id), wird genau ein Objekt (ggf. mit Fehler) geliefert.
 * Listenabfragen liefern immer ein Array. So kann der Mock nicht mehr
 * versehentlich eine Liste für eine Einzelabfrage (oder umgekehrt) liefern.
 *
 * Abgedeckt werden: profiles, customers, invoices (Liste/Einzelabfrage/update/delete)
 * und invoice_items (Liste/insert). Die Rückgaben haben die Form
 * { data, error, count }, wie sie von supabase-js erwartet wird.
 */
export type MockInvoice = {
  id: string
  number: string
  customer: string
  customer_id: string | null
  customer_address: string | null
  client_email: string | null
  date: string
  due_date: string | null
  gross: number
  status: string
  currency: string
  notes: string | null
  net: number | null
  vat: number | null
  subtotal: number | null
  tax_rate: number | null
  tax_amount: number | null
  total: number | null
}

export type MockItem = {
  id: string
  invoice_id: string
  description: string
  quantity: number
  unit_price: number
  line_net: number
}

export type MockProfile = {
  id: string
  company_name: string | null
  name: string | null
  seller_address: string | null
  email: string | null
  phone: string | null
  tax_number: string | null
  vat_id: string | null
  iban: string | null
  tax_rate: number
  tax_mode: 'standard' | 'small_business' | 'tax_exempt'
  currency: string
  payment_terms: string | null
  address: string
  user_id: string
}

const defaultProfile: MockProfile = {
  id: 'user-1',
  company_name: 'Muster GmbH',
  name: 'Muster GmbH',
  seller_address: 'Weg 1, 12345 Musterstadt',
  email: 'rechnung@muster.de',
  phone: '+49 30 0000000',
  tax_number: '12/345/67890',
  vat_id: 'DE123456789',
  iban: 'DE00 1000 0000 0000 0000 00',
  tax_rate: 19,
  tax_mode: 'standard',
  currency: 'EUR',
  payment_terms: '14 Tage',
  address: 'Muster 1',
  user_id: 'user-1',
}

export type SupabaseError = { message: string; code: string }

/** Select-Bezeichner, die ausschließlich in der Rechnungsdetail-Anzeige vorkommen. */
const DETAIL_COLUMNS = ['subtotal', 'tax_amount', 'customer_address', 'client_email', 'total']
/** Schlüssel, deren Filter immer genau eine Zeile auswählen. */
const ID_KEYS = ['id', 'invoice_id']

type InvoiceUpdateResult = Promise<{ data: MockInvoice[]; error: null; count: number }> & {
  single: () => Promise<{ data: MockInvoice | null; error: null; count: number }>
  maybeSingle: () => Promise<{ data: MockInvoice | null; error: null; count: number }>
}

export class InvoiceDbMock {
  invoices: MockInvoice[]
  items: MockItem[]
  profile: MockProfile

  /** Fehler der Einzellade-Anfrage für eine Rechnung (openView/openEdit). */
  detailLoadError: SupabaseError | null = null

  constructor(invoices: MockInvoice[], items: MockItem[]) {
    this.invoices = invoices.map(invoice => ({ ...invoice }))
    this.items = items.map(item => ({ ...item }))
    this.profile = { ...defaultProfile }
  }

  private invoiceById(id: string) {
    return this.invoices.find(invoice => invoice.id === id) ?? null
  }

  from(table: string) {
    const isItems = table === 'invoice_items'

    const listResponse = () => {
      const data = isItems ? this.items : this.invoices
      return { data, error: null, count: data.length }
    }

    const invoiceResponse = (id: string) => ({
      data: this.invoiceById(id),
      error: this.detailLoadError,
      count: this.detailLoadError ? null : 1,
    })

    return {
      select: (columns: string = '*') => {
        // Profil / Kunden: einfache Antwort (Vorgaben der App)
        if (table === 'profiles' || table === 'customers') {
          const profile = { ...this.profile }
          const customer = { ...profile, id: 'c1' }
          const single = table === 'profiles' ? profile : customer
          const one = { data: single, error: null, count: 1 }
          const many = { data: [single], error: null, count: 1 }
          const chain: Record<string, unknown> = {
            maybeSingle: () => Promise.resolve(one),
            single: () => Promise.resolve(one),
            order: () => Promise.resolve(table === 'customers' ? many : one),
          }
          chain.eq = () => chain
          chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(one).then(resolve)
          return chain
        }

        console.log('MOCK SELECT', table, columns.slice(0, 40))
        // Positionen der Rechnung (Liste mit invoice_id-Filter)
        if (isItems) {
          return {
            order: () => Promise.resolve({ data: this.items, error: null, count: this.items.length }),
            eq: (_column: string, value: string) => ({
              order: () =>
                Promise.resolve({
                  data: this.items
                    .filter(item => item.invoice_id === value)
                    .sort((a, b) => a.id.localeCompare(b.id)),
                  error: null,
                  count: this.items.filter(item => item.invoice_id === value).length,
                }),
              then: (resolve: (value: unknown) => unknown) =>
                Promise.resolve({
                  data: this.items.filter(item => item.invoice_id === value),
                  error: null,
                  count: this.items.filter(item => item.invoice_id === value).length,
                }).then(resolve),
            }),
          }
        }

        // Einzelabfrage (voller Select aus openView/openEdit) vs. Liste.
        // Entweder enthält der Select die Detail-Spalten, oder ein Filter greift auf
        // die Primärschlüssel (id) zu – dann ist es eine Einzelabfrage.
        const columnList = columns.split(',').map(part => part.trim())
        const isDetail = columnList.some(column => DETAIL_COLUMNS.includes(column))

        // Behält die Kette, welche id beim letzten .eq('id', …) gewählt wurde.
        let detailId: string | null = null
        const makeDetailChain = (): Record<string, unknown> => {
          const chain: Record<string, unknown> = {
            maybeSingle: () => Promise.resolve(invoiceResponse(detailId ?? '')),
            single: () => Promise.resolve(invoiceResponse(detailId ?? '')),
            then: (resolve: (value: unknown) => unknown) =>
              Promise.resolve(invoiceResponse(detailId ?? '')).then(resolve),
          }
          chain.eq = (_column: string, id: string) => {
            if (ID_KEYS.includes(_column)) detailId = id
            return chain
          }
          return chain
        }

        if (isDetail) {
          return makeDetailChain()
        }

        // Liste: Rechnungsübersicht oder Positionen
        const result = listResponse()
        const makeListChain = (): Record<string, unknown> => {
          const chain: Record<string, unknown> = {
            order: () => chain,
            limit: () => chain,
            range: () => chain,
            // App: .eq('user_id', userId) bei der Übersicht
            eq: () => chain,
            maybeSingle: () => Promise.resolve(result),
            single: () => Promise.resolve(result),
            then: (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve),
          }
          return chain
        }
        return makeListChain()
      },
      insert: (payload: Record<string, unknown>) => ({
        select: () => ({
          single: () => {
            if (table === 'invoices') {
              const created = { ...payload, id: `invoice-${this.invoices.length + 1}` } as MockInvoice
              this.invoices.push(created)
              return Promise.resolve({ data: created, error: null, count: 1 })
            }
            const created = { ...payload, id: `item-${this.items.length + 1}` } as MockItem
            this.items.push(created)
            return Promise.resolve({ data: created, error: null, count: 1 })
          },
        }),
      }),
      update: (payload: Record<string, unknown>) => ({
        eq: (_column: string, id: string) => {
          // Mehrfach verknüpfte Filter (z. B. .eq('id', …).eq('user_id', …)) sind ok.
          let targetId = id
          let selected = false
          const chain: Record<string, unknown> = {
            select: () => {
              if (!selected) {
                const index = this.invoices.findIndex(invoice => invoice.id === targetId)
                selected = true
                if (index < 0) {
                  const result: InvoiceUpdateResult = Object.assign(Promise.resolve({ data: [], error: null, count: 0 }), {
                    single: async () => ({ data: null, error: null, count: 0 }),
                    maybeSingle: async () => ({ data: null, error: null, count: 0 }),
                  })
                  return result
                }
                this.invoices[index] = { ...this.invoices[index], ...payload } as MockInvoice
                const updated = this.invoices[index]
                const listResult = { data: [updated], error: null, count: 1 }
                const singleResult = { data: updated, error: null, count: 1 }
                // Das Mock muss sowohl `await select(...)` (Liste) als auch
                // `.select(...).single()` / `.maybeSingle()` (Einzelupdate) bedienen.
                const result: InvoiceUpdateResult = Object.assign(Promise.resolve(listResult), {
                  single: async () => singleResult,
                  maybeSingle: async () => singleResult,
                })
                return result
              }
              return Promise.resolve({ data: [this.invoices.find(invoice => invoice.id === targetId)], error: null, count: 1 })
            },
          }
          chain.eq = (_col: string, value: string) => {
            if (_col === 'id') targetId = value
            return chain
          }
          return chain
        },
      }),
      delete: () => ({
        eq: (_column: string, id: string) => {
          // Mehrfach verknüpfte Filter (z. B. .eq('id', …).eq('user_id', …)) sind ok.
          let targetId = id
          let selected = false
          const chain: Record<string, unknown> = {
            select: () => {
              if (selected) return Promise.resolve({ data: [{ id: targetId }], error: null, count: 1 })
              const index = this.invoices.findIndex(invoice => invoice.id === targetId)
              selected = true
              if (index < 0) return Promise.resolve({ data: [], error: null, count: 0 })
              this.invoices.splice(index, 1)
              this.items = this.items.filter(item => item.invoice_id !== targetId)
              return Promise.resolve({ data: [{ id: targetId }], error: null, count: 1 })
            },
          }
          chain.eq = (_col: string, value: string) => {
            if (_col === 'id') targetId = value
            return chain
          }
          return chain
        },
      }),
    }
  }
}

/** Standarddaten für die Tests: zwei Rechnungen inkl. Positionen. */
export function defaultData() {
  const invoices: MockInvoice[] = [
    {
      id: 'inv-1',
      number: 'RE-2026-0001',
      customer: 'Kunde Eins',
      customer_id: 'c1',
      customer_address: 'Musterstraße 1 / 12345 Musterstadt',
      client_email: 'kunde.eins@beispiel.de',
      date: '2026-01-10',
      due_date: '2026-01-24',
      gross: 238.0,
      status: 'sent',
      currency: 'EUR',
      notes: 'Zahlbar innerhalb von 14 Tagen.',
      net: 200,
      vat: 38,
      subtotal: 200,
      tax_rate: 19,
      tax_amount: 38,
      total: 238,
    },
    {
      id: 'inv-2',
      number: 'RE-2026-0002',
      customer: 'Kunde Zwei',
      customer_id: null,
      customer_address: 'Beispielweg 5 / 54321 Beispielstadt',
      client_email: 'zwei@beispiel.de',
      date: '2026-02-02',
      due_date: null,
      gross: 59,
      status: 'paid',
      currency: 'EUR',
      notes: null,
      net: 50,
      vat: 9,
      subtotal: 50,
      tax_rate: 19,
      tax_amount: 9,
      total: 59,
    },
  ]

  const items: MockItem[] = [
    {
      id: 'item-1',
      invoice_id: 'inv-1',
      description: 'Webentwicklung',
      quantity: 10,
      unit_price: 20,
      line_net: 200,
    },
    {
      id: 'item-2',
      invoice_id: 'inv-2',
      description: 'Beratung',
      quantity: 2,
      unit_price: 25,
      line_net: 50,
    },
  ]

  return { invoices, items }
}
