import { expect, test, type Page } from '@playwright/test'
import { openGuest } from './helpers'
import { withoutGone } from '../src/domain/gone'
import { LIST_AREAS, idOf, listOf, markDeletions, withList, type Entry } from '../src/domain/syncRecords'
import { joinOlder } from '../src/lib/store/foreignStore'
import type { StoredData } from '../src/lib/store/localStore'
import { person } from './syncKern'
import { filledStore } from './syncServer'

/**
 * Fremdprüfung Z1, Z2, Z3a an 0a6da064: Was nach einer Löschung im anderen Fenster noch eingetragen wurde, darf nicht still weg sein.
 *   KYDON_NO_SERVER=1 npx playwright test tests/fremdpruefung-nachloeschung.spec.ts --project=phone --trace off
 */
type Lose = any
const T0 = '2026-12-01T10:00:00.000Z', FRUEH = '2026-12-23T09:00:00.000Z', SPAET = '2026-12-23T11:00:00.000Z', JETZT = '2026-12-23T12:00:00.000Z'
const mitBea = (): StoredData => { const d = filledStore(); return { ...d, athletes: [...d.athletes.map((a) => ({ ...a, createdAt: T0 })), { ...person('b2', 'Bea'), createdAt: T0, notes: 'alt' } as Lose] } }
const ohneBea = (d: StoredData, at: string) => markDeletions(d, { ...d, athletes: d.athletes.filter((a) => a.id !== 'b2') }, at)
const beaAendern = (d: StoredData, tu: (a: Lose) => void) => { const n = structuredClone(d); tu(n.athletes.find((a) => a.id === 'b2')); return n }
const drin = (r: { data: StoredData; other: StoredData | null }, marke: string) => JSON.stringify([r.data.athletes, r.other]).includes(marke)

for (const [was, tu] of [
  ['Notiz', (a: Lose) => { a.notes = 'MARKE' }],
  ['Name', (a: Lose) => { a.name = 'MARKE' }],
  ['Profil', (a: Lose) => { a.profile = { ...a.profile, firstName: 'MARKE' } }],
] as const)
  for (const seite of ['hier gelöscht, dort danach', 'dort gelöscht, hier danach'] as const)
    test(`Y1 Person ${seite} ${was} geändert: steht in einer Sicherung`, () => {
      const weg = ohneBea(mitBea(), FRUEH), neu = beaAendern(mitBea(), tu)
      expect(drin(seite.startsWith('hier') ? joinOlder(weg, neu, JETZT) : joinOlder(neu, weg, JETZT), 'MARKE')).toBe(true)
    })

test('Y2 Person dort mit nachgehender Uhr gelöscht, hier danach für sie gemessen: steht in einer Sicherung (Grenze 2)', () => {
  const neu = beaAendern(mitBea(), (a) => { a.results = [{ ...filledStore().athletes[0].results[0], id: 'MARKE', createdAt: SPAET }] })
  expect(drin(joinOlder(neu, ohneBea(mitBea(), '2020-01-01T00:00:00.000Z'), JETZT), 'MARKE')).toBe(true)
})
test('Y2b umgekehrt: hier mit nachgehender Uhr gelöscht, dort danach gemessen', () => {
  const neu = beaAendern(mitBea(), (a) => { a.results = [{ ...filledStore().athletes[0].results[0], id: 'MARKE', createdAt: SPAET }] })
  expect(drin(joinOlder(ohneBea(mitBea(), '2020-01-01T00:00:00.000Z'), neu, JETZT), 'MARKE')).toBe(true)
})

/** Welche Bereiche verlieren eine Änderung, weil der Eintrag keine Zeit trägt oder als unveränderlich gilt? */
test('Y3 je Bereich: Eintrag hier gelöscht, dort danach geändert (updatedAt, wo der Bereich es führt)', () => {
  const still: string[] = []
  for (const area of LIST_AREAS) {
    const e = { id: 'x', day: '2026-12-22', measuredOn: '2026-12-22', createdAt: T0, updatedAt: T0, note: 'alt' } as Entry
    const start = { ...filledStore(), athletes: filledStore().athletes.map((a) => withList(a, area, [e])) }
    const weg = markDeletions(start, { ...start, athletes: start.athletes.map((a) => withList(a, area, [])) }, FRUEH)
    const neu = { ...start, athletes: start.athletes.map((a) => withList(a, area, [{ ...e, note: 'MARKE', updatedAt: SPAET }])) }
    try { if (!drin(joinOlder(weg, neu, JETZT), 'MARKE')) still.push(area) } catch (x) { still.push(`${area}: ${String(x).slice(0, 60)}`) }
  }
  console.log('  [Y3] still weg:', still)
  expect(still).toEqual([])
})

test('Y4 Zufall ohne Ausnahmen: Messungen, Einheiten, Personen; nichts Gelöschtes kommt zurück, keine spätere Eingabe ist still weg', () => {
  const rot: string[] = []
  for (let lauf = 0; lauf < Number(process.env.KYDON_LAEUFE ?? 2000) && rot.length < 5; lauf++) {
    let s = lauf >>> 0
    const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    const g = [mitBea(), mitBea()] as Lose[]
    const sicher: string[] = [], spur: string[] = []
    const lebt = new Map<string, string>(), tot = new Map<string, string>()
    /** Zuletzt gelöscht gilt, auch wenn das Fenster die Änderung des anderen nicht kannte. */
    const weg = (id: string) => { for (const [m, wo] of lebt) if (wo.endsWith(`/${id}`)) lebt.delete(m) }
    for (let i = 0; i < 8; i++) {
      const w = r() < 0.5 ? 0 : 1, at = new Date(Date.UTC(2026, 11, 23, 10, 0, i + 1)).toISOString()
      const vor = g[w], d = structuredClone(vor), a = d.athletes[Math.floor(r() * d.athletes.length)]
      const area = r() < 0.5 ? 'results' : 'workouts', was = r()
      if (was < 0.45) {
        const id = `N${lauf}-${i}`
        a[area].push({ ...structuredClone((filledStore().athletes[0] as Lose)[area][0]), id, createdAt: at, ...(area === 'workouts' ? { updatedAt: at, title: id } : { performedAt: at }) })
        lebt.set(id, `${a.id}/${id}`); spur.push(`${w} neu ${a.id} ${id}`)
      } else if (was < 0.6 && a.workouts.length) {
        const e = a.workouts[Math.floor(r() * a.workouts.length)]; const m = `T${lauf}-${i}`
        lebt.delete(e.title); e.title = m; e.updatedAt = at; lebt.set(m, `${a.id}/${e.id}`); spur.push(`${w} ändert ${e.id} ${m}`)
      } else if (was < 0.85 && a[area].length) {
        const [e] = a[area].splice(Math.floor(r() * a[area].length), 1)
        weg(e.id); tot.set(e.id, at); spur.push(`${w} löscht ${e.id}`)
      } else if (d.athletes.length > 1) {
        d.athletes = d.athletes.filter((x: Lose) => x !== a); for (const [m, wo] of lebt) if (wo.startsWith(`${a.id}/`)) lebt.delete(m)
        tot.set(`person ${a.id}`, at); spur.push(`${w} löscht Person ${a.id}`)
      } else continue
      g[w] = markDeletions(vor, d, at)
      if (w === 1) { const { data, other } = joinOlder(g[0], g[1], at); g[0] = data; if (other) sicher.push(JSON.stringify(other)) }
    }
    const { data, other } = joinOlder(g[0], g[1], JETZT); if (other) sicher.push(JSON.stringify(other))
    const text = JSON.stringify(data.athletes.map((x) => [x.results, x.workouts]))
    for (const m of lebt.keys()) if (!text.includes(`"${m}"`) && !sicher.some((x) => x.includes(`"${m}"`))) rot.push(`Lauf ${lauf}: ${m} nirgends: ${spur.join('; ')}`)
    for (const k of tot.keys()) if (/^N/.test(k) && text.includes(`"id":"${k}"`)) rot.push(`Lauf ${lauf}: ${k} wieder da: ${spur.join('; ')}`)
  }
  expect(rot).toEqual([])
})

test('Y6 zweite Anwendung ändert nichts, und jedes Gelöschte je Bereich geht aus der Zweitschrift', () => {
  const rest: string[] = []
  for (const area of LIST_AREAS) {
    const e = { id: 'x', day: '2026-12-22', measuredOn: '2026-12-22', createdAt: T0, note: 'MARKE' } as Entry
    const start = { ...filledStore(), athletes: filledStore().athletes.map((a) => withList(a, area, [e])) }
    const weg = markDeletions(start, { ...start, athletes: start.athletes.map((a) => withList(a, area, [])) }, FRUEH)
    const left = withoutGone(start, weg)!
    if (listOf(left.athletes[0], area).some((x) => idOf(area, x) === idOf(area, e))) rest.push(area)
    expect(withoutGone(left, weg)).toBe(left)
  }
  expect(rest).toEqual([])
})

/** Zwei Fenster: `alt` schreibt wie die vorige Fassung den ganzen Bestand, wie er ihn kennt; das neue verarbeitet es über das Speicherereignis. */
const KEY = 'kydon.data.v1'
const lies = (page: Page): Promise<Lose> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY)
const ueberall = (page: Page): Promise<string[]> => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((ja) => { const r = indexedDB.open('kydon'); r.onsuccess = () => ja(r.result) })
  const s = db.transaction('snapshots').objectStore('snapshots'), k = s.getAllKeys(), v = s.getAll()
  await new Promise<void>((ja) => { v.onsuccess = () => ja() }); db.close()
  return [...Object.entries({ ...localStorage }), ...k.result.map((x, i) => [`idb:${String(x)}`, JSON.stringify(v.result[i])] as [string, string])].filter(([, t]) => t.includes('MARKE')).map(([n]) => n)
})
for (const [was, tu] of [
  ['Notiz', (a: Lose, i: number) => { a.notes = `MARKE${i}` }],
  ['Messung', (a: Lose, i: number) => { a.results = [...(a.results ?? []), { ...filledStore().athletes[0].results[0], id: `00000000-0000-4000-8000-0000000001${10 + i}`, notes: `MARKE${i}`, createdAt: new Date().toISOString() }] }],
] as const)
  test(`Y7 im Browser: Person im neuen Fenster gelöscht, im älteren danach dreimal ${was} eingetragen: es steht irgendwo auf dem Gerät`, async ({ page, context }) => {
    test.skip(process.env.KYDON_NO_SERVER === '1', 'braucht den Bau'); test.setTimeout(90_000)
    await openGuest(page); await page.goto('/tests/cooper_12min'); await page.getByLabel(/^Distanz/).fill('3000'); await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect.poll(async () => JSON.stringify(await lies(page))).toContain('3000')
    const alt = await context.newPage(); await alt.goto('/manifest.webmanifest')
    const jetzt = await lies(page), bea = { ...structuredClone(jetzt.athletes[0]), id: '00000000-0000-4000-8000-0000000000b2', name: 'Bea', isSelf: false, results: [], createdAt: T0 }
    const kennt = { ...jetzt, version: jetzt.version - 1, athletes: [...jetzt.athletes, bea] }
    // Hier gelöscht, wie es `deleteAthlete` hinterlässt.
    await page.goto('/manifest.webmanifest')
    await page.evaluate(([k, d]) => localStorage.setItem(k, d), [KEY, JSON.stringify({ ...jetzt, deletions: [...(jetzt.deletions ?? []), { area: 'person', id: bea.id, at: new Date().toISOString(), n: 1, gone: true }] })])
    await page.goto('/'); await page.waitForTimeout(3000)
    for (let i = 0; i < 3; i++) { tu(kennt.athletes[1], i); await alt.evaluate(([k, d]) => localStorage.setItem(k, d), [KEY, JSON.stringify(kennt)]); await alt.waitForTimeout(1500) }
    await page.waitForTimeout(3000)
    const wo = await ueberall(page), s = await lies(page)
    console.log('  [Y7]', was, JSON.stringify({ wo, version: s.version, personen: s.athletes.length, sicherungen: JSON.parse((await page.evaluate(() => localStorage.getItem('kydon.unsent.v1'))) ?? '[]').length, hinweis: (await page.locator('body').innerText()).match(/Sicherung[^.]*\./)?.[0] ?? null }))
    expect(s.athletes.length, 'Person bleibt gelöscht').toBe(1); expect(wo.length).toBeGreaterThan(0)
  })
