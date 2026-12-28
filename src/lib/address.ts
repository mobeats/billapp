/**
 * Zerlegt eine gespeicherte Geschäftsadresse in Straße und PLZ/Ort.
 *
 * Die Datenbank speichert die Adresse weiterhin als einen Freitext. Dieses
 * Modul ist nur für die Anzeige zuständig und verändert die Daten nicht.
 * Es unterstützt sowohl "Straße, 10035 Ort" als auch "Straße 10035 Ort"
 * sowie mehrzeilige Eingaben.
 */

export type AddressParts = { street: string; city: string }

export function splitAddress(address?: string | null): AddressParts | null {
  if (!address) return null

  const lines = address
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)

  if (lines.length === 0) return null

  const splitAtPostcode = (value: string): AddressParts | null => {
    const match = value.match(/\b(\d{5})\b/)
    if (!match) return null
    const index = match.index ?? 0
    const street = value.slice(0, index).replace(/[,;]\s*$/, '').trim()
    const city = `${match[1]} ${value.slice(index + match[0].length).trim()}`.trim()
    return street && city ? { street, city } : null
  }

  if (lines.length > 1) {
    const firstParts = splitAtPostcode(lines[0])
    if (firstParts) {
      const city = [firstParts.city, ...lines.slice(1)].filter(Boolean).join(' ')
      return { street: firstParts.street, city }
    }
    return { street: lines[0], city: lines.slice(1).join(' ') }
  }

  const single = lines[0]
  const postcodeParts = splitAtPostcode(single)
  if (postcodeParts) return postcodeParts

  if (single.includes(',')) {
    const parts = single.split(',').map(part => part.trim()).filter(Boolean)
    if (parts.length >= 2) return { street: parts[0], city: parts.slice(1).join(' ') }
  }

  return null
}

/** Adresse als Anzeigelinien: Straße und PLZ/Ort getrennt (oder eine Zeile). */
export function addressLines(address?: string | null): string[] {
  const parts = splitAddress(address)
  if (parts) return [parts.street, parts.city]
  const trimmed = address?.trim()
  return trimmed ? [trimmed] : []
}