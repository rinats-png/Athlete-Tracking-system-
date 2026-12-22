import { expect, test } from '@playwright/test'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER } from './syncServer'

/**
 * Wessen Einwilligung und wessen Widerruf es ist, wenn mehrere Konten dasselbe
 * Gerät benutzen, und wann ein Widerruf als erledigt gilt
 * (docs/datenschutz-art9-abgleich.md).
 *
 * Ohne Browser (`syncKern.ts`), gegen eine NACHBILDUNG des Servers: belegt die
 * Entscheidungen der App, nicht das Verhalten der Datenbank. Nur synthetische Daten.
 */

test.beforeEach(() => test.setTimeout(120_000))

const health = { profile: { ...person('athlete-1', 'Ich').profile, restingHr: 51 } }
const store = () => storeOf(person('athlete-1', 'Ich', health))

/** Ein Gerät, auf dem das erste Konto eingewilligt und abgeglichen hat. */
async function first(granted = true) {
  const server = new KernServer()
  if (granted) server.consentOf(USER, true)
  const a = await Geraet.neu(server, store())
  expect((await a.sync()).ok).toBe(true)
  return { server, a }
}
/** Abgemeldet, und am selben Gerät meldet sich ein anderes Konto an. */
const signIn = (d: Geraet, user: string) => Geraet.neu(d.server, null, user, d)

test('ein offener Widerruf wird dem nächsten Konto nicht als seiner gezeigt', async () => {
  const { server, a } = await first()
  server.consentOf(USER, false)
  a.plan = (_n, method) => (method === 'GET' ? undefined : 'offline')
  expect((await a.sync()).ok).toBe(false)
  expect(a.k.removalOpen()).toBe('own')
  const b = await signIn(a, TRAINER)
  expect(b.k.removalOpen()).toBeNull()
  // Auch der eigene nicht: hier liegt nichts, was ein Abgleich dieses Kontos entfernen könnte.
  await b.k.setSensitiveConsent(false, 'self', false)
  expect(b.k.removalOpen()).toBeNull()
  expect((await signIn(b, USER)).k.removalOpen()).toBe('own')
})
