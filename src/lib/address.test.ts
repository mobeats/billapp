import { describe, expect, it } from 'vitest'
import { addressLines, splitAddress } from './address'

describe('Adressaufteilung', () => {
  it('trennt Straße und PLZ/Ort ohne Komma', () => {
    expect(splitAddress('Berliner Tor 123 10035 Berlin')).toEqual({
      street: 'Berliner Tor 123',
      city: '10035 Berlin',
    })
  })

  it('trennt Straße und PLZ/Ort mit Komma', () => {
    expect(splitAddress('Berliner Tor 123, 10035 Berlin')).toEqual({
      street: 'Berliner Tor 123',
      city: '10035 Berlin',
    })
  })

  it('behandelt mehrzeilige Adressen', () => {
    expect(splitAddress('Berliner Tor 123\n10035 Berlin')).toEqual({
      street: 'Berliner Tor 123',
      city: '10035 Berlin',
    })
  })

  it('liefert eine Zeile, wenn keine Trennung möglich ist', () => {
    expect(addressLines('Musterstraße 1')).toEqual(['Musterstraße 1'])
  })

  it('liefert keine Zeilen für eine leere Adresse', () => {
    expect(addressLines('')).toEqual([])
    expect(addressLines(null)).toEqual([])
  })
})