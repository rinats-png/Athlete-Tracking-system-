import { expect, test } from '@playwright/test'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'
import { FakeServer, USER, device, doc, syncState } from './syncServer'

/**
 * Eine Anfrage ohne Antwort und ohne Fehler (Funkloch, eingeschlafene Leitung) hing
 * für immer: Der Lauf endete nie, die Sperre `kydon-sync` blieb belegt, und bis zum
 * Neuladen wurde nie mehr abgeglichen (Fremdprüfung N1).
 *
 * Jede Anfrage eines Laufs hängt hier einmal, auf drei Arten. Der Lauf muss enden,
 * ehrlich sagen, dass er es nicht geschafft hat, und der nächste muss alles nachholen.
 *
 * Zuerst ohne Browser; Fristen ab einer halben Minute laufen in der Nachbildung tausendmal
 * so schnell (`syncKern.ts`).
 */

const notiz = (d: Geraet) => d.athlete('athlete-1')!.notes

/** Endet das in angemessener Zeit? */
const endet = <T>(p: Promise<T>): Promise<T | 'hängt'> => Promise.race([p, new Promise<'hängt'>((r) => setTimeout(() => r('hängt'), 3_000))])

async function paar() {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich'), person('u-anna', 'Anna')))
  expect((await a.sync()).ok).toBe(true)
  const b = await Geraet.neu(server)
  expect((await b.sync()).ok).toBe(true)
  b.edit('athlete-1', () => ({ notes: 'von b' }))
  expect((await b.sync()).ok).toBe(true)
  a.edit('u-anna', () => ({ notes: 'von a' }))
  return { server, a, b }
}

for (const art of ['stumm', 'stummNach', 'stockt'] as const satisfies readonly Fehler[]) {
  test(`${{ stumm: 'keine Antwort und kein Fehler', stummNach: 'angekommen, aber die Antwort kommt nie', stockt: 'die Antwort beginnt und hört nie auf' }[art]}: der Lauf endet, und der nächste holt es nach`, async () => {
    for (let stelle = 0, n = 1; stelle < n; stelle++) {
      const { a, b } = await paar()
      n = 0
      let wo = ''
      a.plan = (_i, method, url) => {
        if (n++ !== stelle) return undefined
        wo = `${method} ${new URL(url).pathname}`
        return art
      }
      const erster = await endet(a.sync())
      a.plan = null
      expect(erster, `Anfrage ${stelle}: ${wo}`).not.toBe('hängt')
      expect(await endet(a.sync()), `danach, Anfrage ${stelle}: ${wo}`).toMatchObject({ ok: true })
      await b.sync()
      for (const d of [a, b]) {
        expect(notiz(d)).toBe('von b')
        expect(d.athlete('u-anna')!.notes).toBe('von a')
        expect(d.conflicts).toEqual([])
      }
    }
  })
}

test('im Browser: eine Leitung, auf der nichts kommt; nach der Frist gleicht die App von selbst ab, ohne Neuladen', async ({ browser }) => {
  test.setTimeout(90_000)
  const server = new FakeServer()
  const { context, page } = await device(browser, server, storeOf(person('athlete-1', 'Ich', { notes: 'unterwegs' })))
  await page.clock.install()
  let haengend = 0
  let still = true
  // Nie beantwortet: genau das, was ein Funkloch dem Browser zeigt.
  await context.route('**/rest/v1/athlete_documents**', async (route) => {
    if (!still) return route.fallback()
    haengend++
    await new Promise(() => {})
  })
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect.poll(async () => { await page.clock.runFor(1_000); return haengend }, { timeout: 30_000 }).toBeGreaterThan(0)
  still = false
  await page.clock.runFor(50_000)
  expect((await syncState(page)).lastSyncedAt, 'vor der Frist wartet sie noch').toBeNull()
  await expect.poll(async () => { await page.clock.runFor(5_000); return (await syncState(page)).lastSyncedAt }, { timeout: 40_000 }).not.toBeNull()
  expect(doc(server).notes).toBe('unterwegs')
})
