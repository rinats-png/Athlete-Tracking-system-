import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { emptyAthlete, emptyData } from '../src/lib/store/schema'
import { openDemo, openGuest } from './helpers'

/**
 * Fremdprüfung (docs/sprint/FREMDPRUEFUNG-P0.md): voller Gerätespeicher bei der Erfassung durch den Trainer.
 * Massstab: «gespeichert» steht nur, wenn der Wert im `localStorage` liegt; nichts geht verloren; ein berichtigter
 * Wert, der nie gesichert war, taucht nicht wieder auf; nichts steht doppelt da.
 */
const DATA = 'kydon.data.v1'
const DAY = '2026-11-20'
const GROUP = `/trainer/gruppentest?test=grip_strength&tag=${DAY}`
const LAEUFE = Number(process.env.KYDON_LAEUFE ?? 6)
const SAAT = Number(process.env.KYDON_SAAT ?? 1)

const person = (id: string, name: string) => {
  const a = emptyAthlete(id)
  a.name = name
  a.isSelf = false
  a.profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
  a.consent = { ...a.consent, grantedAt: '2026-01-01T00:00:00.000Z', grantedBy: 'Prüflauf' }
  return a
}
async function neu(context: BrowserContext): Promise<Page> {
  const page = await context.newPage()
  await page.addInitScript((key) => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === key && sessionStorage.getItem('voll')) throw new DOMException('Speicher voll', 'QuotaExceededError')
      return set.call(this, k, v)
    }
  }, DATA)
  return page
}
async function trainer(context: BrowserContext): Promise<Page> {
  const page = await neu(context)
  await openGuest(page)
  const data = emptyData()
  data.role = 'coach'
  data.athletes = [person('p-ada', 'Ada'), person('p-ben', 'Ben')]
  data.activeAthleteId = 'p-ada'
  await page.evaluate(([k, d]) => localStorage.setItem(k, d), [DATA, JSON.stringify(data)] as const)
  return page
}
const voll = (page: Page, on: boolean) => page.evaluate((v) => (v ? sessionStorage.setItem('voll', '1') : sessionStorage.removeItem('voll')), on)
const liegt = (page: Page): Promise<Record<string, number[]>> =>
  page.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k)!)
    return Object.fromEntries(d.athletes.map((a: { name: string; results: { score: number }[] }) => [a.name, a.results.map((r) => r.score).sort()]))
  }, DATA)
const feld = (page: Page, name: string) => page.getByLabel(new RegExp(`^${name}`)).first()
const auf = async (page: Page) => { await page.goto(GROUP, { waitUntil: 'domcontentloaded' }); await expect(feld(page, 'Ada')).toBeVisible() }
const speichern = (page: Page) => page.getByRole('button', { name: /Werte speichern/ }).click()
const erfolg = (page: Page) => page.getByText(/Ergebnis(se)? gespeichert\./)

test('SV1 zweimal neu geladen bei weiter vollem Speicher, dann berichtigt: nur der berichtigte Wert', async ({ context }) => {
  const p = await trainer(context)
  await auf(p)
  await feld(p, 'Ada').fill('41')
  await voll(p, true)
  await speichern(p)
  await p.waitForTimeout(700)
  for (let i = 0; i < 2; i++) {
    await p.reload({ waitUntil: 'domcontentloaded' })
    await expect(p.getByTestId('storage-blocked')).toBeVisible()
    await expect(p.getByTestId('group-save-failed')).toBeVisible()
    await expect(feld(p, 'Ada')).toHaveValue('41')
    await p.waitForTimeout(500)
  }
  await feld(p, 'Ada').fill('42')
  await speichern(p)
  await expect(erfolg(p)).toHaveCount(0)
  await p.waitForTimeout(500)
  await voll(p, false)
  await p.reload({ waitUntil: 'domcontentloaded' })
  await expect.poll(() => liegt(p)).toEqual({ Ada: [42], Ben: [] })
})

test('SV2 zweites Fenster speichert, während das erste voll ist: nichts verloren, nichts doppelt', async ({ context }) => {
  const a = await trainer(context)
  await auf(a)
  const b = await neu(context)
  await auf(b)
  await feld(a, 'Ada').fill('41')
  await voll(a, true)
  await speichern(a)
  await expect(a.getByTestId('group-save-failed')).toBeVisible()
  await b.waitForTimeout(900)
  await feld(b, 'Ben').fill('50')
  await speichern(b)
  await expect(erfolg(b)).toBeVisible()
  await expect.poll(() => liegt(b)).toEqual({ Ada: [41], Ben: [50] })
  await a.waitForTimeout(500)
  await expect(a.getByTestId('group-save-failed')).toHaveCount(0)
  await voll(a, false)
  if ((await feld(a, 'Ada').inputValue()) === '41') await speichern(a)
  await a.waitForTimeout(400)
  expect(await liegt(a)).toEqual({ Ada: [41], Ben: [50] })
})

for (const beide of [false, true]) test(`SV3 das zweite Fenster${beide ? ', auch voll,' : ''} berichtigt den ungesicherten Wert: Der alte steht nicht daneben`, async ({ context }) => {
  const a = await trainer(context)
  await auf(a)
  const b = await neu(context)
  await auf(b)
  await feld(a, 'Ada').fill('41')
  await voll(a, true)
  await speichern(a)
  await b.waitForTimeout(900)
  await expect(b.getByTestId('group-save-failed'), 'auch hier steht, dass er nicht gesichert ist').toBeVisible()
  await feld(b, 'Ada').fill('42')
  if (beide) {
    await voll(b, true)
    await speichern(b)
    await expect(erfolg(b)).toHaveCount(0)
    await voll(b, false)
  }
  await speichern(b)
  await expect(erfolg(b)).toBeVisible()
  expect(await liegt(b)).toEqual({ Ada: [42], Ben: [] })
})

test('SV4 Demo: Die Beispieldaten gelten nicht als ungesichert', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (/data/.test(k)) { try { const d = JSON.parse(localStorage.getItem(k)!); if (d.athletes) { d.role = 'coach'; localStorage.setItem(k, JSON.stringify(d)) } } catch { /* anderes */ } } } })
  for (const weg of ['/trainer/testtag', GROUP]) {
    await page.goto(weg, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(800)
    await expect(page.getByText('Nicht gesichert')).toHaveCount(0)
  }
  const feldchen = page.locator('main input[inputmode="decimal"]').first()
  if (await feldchen.isVisible().catch(() => false)) {
    await feldchen.fill('41')
    await speichern(page)
    await expect(erfolg(page)).toBeVisible()
  } else console.log('SV4: keine Eingabe in der Demo', await page.locator('main').innerText())
})

function zufall(seed: number) {
  let s = seed >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
for (let i = 0; i < LAEUFE; i++) {
  const saat = SAAT + i
  test(`SVZ Zufall ${saat}: voll, frei, neu laden, berichtigen`, async ({ context }) => {
    const rnd = zufall(saat)
    const p = await trainer(context)
    await auf(p)
    const weg: string[] = []
    let istVoll = false
    let wert = 30
    /** Je Person: was gesichert sein muss, und der letzte noch ungesicherte Wert. */
    const fest: Record<string, number[]> = { Ada: [], Ben: [] }
    const offen: Record<string, number | null> = { Ada: null, Ben: null }
    /** Alles Offene geht mit jedem gelungenen Schreiben mit. */
    const angekommen = () => { for (const n of ['Ada', 'Ben']) if (offen[n] != null) { fest[n].push(offen[n]!); offen[n] = null } }
    for (let k = 0; k < 9; k++) {
      const r = rnd()
      if (r < 0.55) {
        const n = rnd() < 0.6 ? 'Ada' : 'Ben'
        const zurueck = p.getByRole('button', { name: /Weitere Werte|Nächste|Zurück zur Eingabe|Noch/ }).first()
        if (!(await feld(p, n).isVisible().catch(() => false))) { if (await zurueck.isVisible().catch(() => false)) await zurueck.click(); else await auf(p) }
        // Was sonst noch in den Feldern steht, würde mitgespeichert: nur diese Person.
        const andere = n === 'Ada' ? 'Ben' : 'Ada'
        await feld(p, andere).fill('')
        wert++
        await feld(p, n).fill(String(wert))
        await speichern(p)
        weg.push(`${n}=${wert}${istVoll ? ' (voll)' : ''}`)
        // Ein ungesicherter Wert derselben Station wird ersetzt, nicht ergänzt.
        offen[n] = wert
        if (!istVoll) angekommen()
        await expect(erfolg(p), weg.join(', ')).toHaveCount(istVoll ? 0 : 1)
        if (istVoll) await expect(p.getByTestId('group-save-failed'), weg.join(', ')).toBeVisible()
        await p.waitForTimeout(400)
      } else if (r < 0.8) {
        istVoll = !istVoll
        await voll(p, istVoll)
        weg.push(istVoll ? 'voll' : 'frei')
      } else {
        await p.waitForTimeout(500)
        await auf(p)
        await p.waitForTimeout(500)
        weg.push('neu geladen')
        // Beim Start holt die App die Zweitschrift und schreibt sie, wenn Platz ist.
        if (!istVoll) angekommen()
      }
      const da = await liegt(p)
      for (const n of ['Ada', 'Ben']) expect(da[n], `${n} nach: ${weg.join(', ')}`).toEqual([...fest[n]].sort())
    }
    await p.waitForTimeout(500)
    await voll(p, false)
    await auf(p)
    angekommen()
    await expect.poll(() => liegt(p), { message: weg.join(', ') }).toEqual({ Ada: [...fest.Ada].sort(), Ben: [...fest.Ben].sort() })
  })
}
