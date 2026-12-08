import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll, vi } from 'vitest'

beforeAll(() => {
  // happy-dom: Form-Elemente/relative URLs für die Test-Daten
  Object.defineProperty(window, 'matchMedia', { writable: true, value: (query: string) => ({ matches: false, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false }) })
  // jsPDF im jsdom nicht vollständig nutzbar (Canvas) – im Rechnungsmodus nicht aufgerufen
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
