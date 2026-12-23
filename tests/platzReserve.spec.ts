import { expect, test } from '@playwright/test'
import { aiConsentState, withdrawAiConsent } from '../src/lib/aiConsent'
import { AI_CONSENT_VERSION } from '../supabase/functions/_shared/phrase'
import { readSensitiveConsent, writeSensitiveConsent } from '../src/lib/sensitiveConsent'
import { noteDeletion, unclearDeletion } from '../src/lib/supabase/deletionNote'
import { endedShares, noteEnded, noteRetraction, readRetractions, retractionCount } from '../src/lib/supabase/retractionQueue'
import { AUTH_KEY, holdReserve } from '../src/lib/supabase/session'
import { setSyncEnabled, syncEnabled, syncPausedAt } from '../src/lib/supabase/syncPreference'
import { claimStore, leaveDeletions, markAthleteDeleted, readSyncOwner, readSyncState } from '../src/lib/supabase/syncState'

/**
 * Voller Gerätespeicher und die kleinen, wichtigen Vermerke.
 *
 * DER FEHLER, DEN DAS BEHEBT: war der Speicher bis aufs letzte Zeichen voll,
 * scheiterte jeder dieser Schreibvorgänge still. Ein Widerruf galt dann nicht:
 * die Einwilligung von davor blieb stehen. Eine Löschung kam mit dem nächsten
 * Abgleich zurück. Dafür hält die App Platz frei (`session.ts`).
 */
const ICH = 'konto-a'
const LIMIT = 40_000

class Speicher {
  #map = new Map<string, string>()
  constructor(public limit: number) {
    return new Proxy(this, { ownKeys: (t) => [...t.#map.keys()], getOwnPropertyDescriptor: (t, k) => (t.#map.has(String(k)) ? { enumerable: true, configurable: true, value: t.#map.get(String(k)) } : undefined), get: (t, k) => { const v = Reflect.get(t, k, t); return typeof v === 'function' ? v.bind(t) : v } })
  }
  #size = () => [...this.#map].reduce((n, [k, v]) => n + k.length + v.length, 0)
  getItem(k: string) { return this.#map.get(k) ?? null }
  setItem(k: string, v: string) {
    const before = this.#map.get(k)
    this.#map.set(k, String(v))
    if (this.#size() <= this.limit) return
    if (before == null) this.#map.delete(k)
    else this.#map.set(k, before)
    throw new DOMException('voll', 'QuotaExceededError')
  }
  removeItem(k: string) { this.#map.delete(k) }
  clear() { this.#map.clear() }
  key(i: number) { return [...this.#map.keys()][i] ?? null }
  get length() { return this.#map.size }
}
const g = globalThis as { localStorage?: unknown; window?: unknown }

/** Speicher mit gehaltener Reserve; `fuellen` belegt den Rest bis aufs letzte Zeichen. */
function geraet(): { fuellen: () => void } {
  const speicher = new Speicher(LIMIT)
  g.localStorage = speicher
  g.window = Object.assign(new EventTarget(), { localStorage: speicher })
  speicher.setItem(AUTH_KEY, JSON.stringify({ access_token: 't', refresh_token: 'r', user: { id: ICH, email: '' } }))
  holdReserve()
  return {
    fuellen: () => {
      let text = ''
      for (let n = LIMIT; n >= 1; n = Math.floor(n / 2))
        for (;;) {
          try {
            speicher.setItem('fuellung', text + 'x'.repeat(n))
            text += 'x'.repeat(n)
          } catch {
            break
          }
        }
      expect(() => speicher.setItem('noch', '')).toThrow()
    },
  }
}
test.afterEach(() => {
  delete g.localStorage
  delete g.window
})

test('ein Widerruf der Einwilligung gilt auch bei vollem Speicher', () => {
  const { fuellen } = geraet()
  claimStore()
  writeSensitiveConsent({ state: 'granted', at: '2026-12-01T08:00:00.000Z' } as never, ICH)
  expect(readSensitiveConsent().state).toBe('granted')
  fuellen()
  writeSensitiveConsent({ state: 'withdrawn', at: '2026-12-02T08:00:00.000Z', pending: true } as never, ICH)
  expect(readSensitiveConsent()).toMatchObject({ state: 'withdrawn', pending: true })
})

test('reicht auch die Reserve nicht, bleibt die Einwilligung von davor trotzdem nicht stehen', () => {
  const { fuellen } = geraet()
  claimStore()
  writeSensitiveConsent({ state: 'granted' } as never, ICH)
  ;(g.localStorage as Speicher).removeItem('kydon.reserve')
  fuellen()
  writeSensitiveConsent({ state: 'withdrawn', at: '2026-12-02T08:00:00.000Z', pending: true } as never, ICH)
  expect(readSensitiveConsent().state).not.toBe('granted')
})

test('ein Widerruf der KI-Texte gilt auch bei vollem Speicher', async () => {
  const { fuellen } = geraet()
  claimStore()
  localStorage.setItem(`kydon.ai.consent.v1:${ICH}`, JSON.stringify({ state: 'granted', version: AI_CONSENT_VERSION, at: '2026-12-01T08:00:00.000Z' }))
  expect(aiConsentState()).toBe('granted')
  fuellen()
  void withdrawAiConsent()
  expect(aiConsentState()).toBe('withdrawn')
})

test('ein Entzug beim Trainer bleibt vorgemerkt', () => {
  const { fuellen } = geraet()
  claimStore()
  fuellen()
  noteRetraction('a1', 'lab')
  expect(readRetractions(ICH)).toMatchObject([{ athleteId: 'a1', category: 'lab', withdrawn: true }])
  expect(retractionCount(ICH)).toBe(1)
  noteEnded(ICH, { athleteId: 'a1', category: 'lab', coachId: 'c1' })
  expect(endedShares()).toHaveLength(1)
})

test('der Vermerk vor «Konto löschen» steht', () => {
  geraet().fuellen()
  noteDeletion(ICH)
  expect(unclearDeletion()).toBe(ICH)
})

test('der Besitzer des Bestands steht, und eine gelöschte Person bleibt vorgemerkt', () => {
  geraet().fuellen()
  expect(claimStore()).toBe(true)
  expect(readSyncOwner()).toBe(ICH)
  markAthleteDeleted('a1', '2026-12-02T08:00:00.000Z')
  expect(readSyncState()).toMatchObject({ pool: ICH, deleted: { a1: '2026-12-02T08:00:00.000Z' } })
})

test('«Abgleich aus» gilt', () => {
  geraet().fuellen()
  setSyncEnabled(false, '2026-12-02T08:00:00.000Z')
  expect(syncEnabled()).toBe(false)
  expect(syncPausedAt()).toBe('2026-12-02T08:00:00.000Z')
})

test('Löschungen warten auf ihr Konto', () => {
  const { fuellen } = geraet()
  claimStore()
  markAthleteDeleted('a1', '2026-12-02T08:00:00.000Z')
  fuellen()
  leaveDeletions(ICH, [])
  expect((g.localStorage as Speicher).getItem(`kydon.sync.deleted.v1:${ICH}`)).toContain('a1')
})
