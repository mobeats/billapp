// Zentrale Währungsliste und Formatierung.
// Keine Umrechnung: Beträge bleiben in ihrer Währung, es wird nur angezeigt.
export type Currency = 'EUR' | 'PLN' | 'USD' | 'GBP' | 'CHF' | 'CZK'

export const CURRENCIES: { code: Currency; label: string; symbol: string }[] = [
  { code: 'EUR', label: 'EUR – Euro (€)', symbol: '€' },
  { code: 'PLN', label: 'PLN – Polnischer Złoty (zł)', symbol: 'zł' },
  { code: 'USD', label: 'USD – US-Dollar ($)', symbol: '$' },
  { code: 'GBP', label: 'GBP – Britisches Pfund (£)', symbol: '£' },
  { code: 'CHF', label: 'CHF – Schweizer Franken (CHF)', symbol: 'CHF' },
  { code: 'CZK', label: 'CZK – Tschechische Krone (Kč)', symbol: 'Kč' },
]

export const DEFAULT_CURRENCY: Currency = 'EUR'

export function isCurrency(value: unknown): value is Currency {
  return typeof value === 'string' && CURRENCIES.some((c) => c.code === value)
}

// Symbol der Währung (z. B. 'zł'), 'CHF' als Code, weil es keinen einheitlichen
// einstelligen Symbol-Zeichensatz mit klarer Darstellung hat.
export function currencySymbol(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? code
}

/**
 * Formatiert einen Betrag in der angegebenen Währung.
 * Aufbau: [Symbol/Betrag] gemäß locale de-DE, aber Symbol deterministisch
 * (nicht von ICU je Währung abhängig), damit Tabelle, UI und PDF identisch sind.
 */
export function money(value: number, currency: string = DEFAULT_CURRENCY): string {
  const code = isCurrency(currency) ? currency : DEFAULT_CURRENCY
  const symbol = currencySymbol(code)
  const amount = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0)
  const withSpaces = `${amount} ${symbol}`
  // EUR: Symbol hinter der Zahl (wie bisher). Für andere Währungen bleibt der
  // Symbol-Zusatz am Ende, damit alle Fälle einheitlich lesbar sind.
  return withSpaces
}

/** Reiner Code-Label, z. B. "PLN" (für Spaltenüberschriften, z. B. Summenzeile). */
export function currencyCode(code: string): string {
  return isCurrency(code) ? code : DEFAULT_CURRENCY
}