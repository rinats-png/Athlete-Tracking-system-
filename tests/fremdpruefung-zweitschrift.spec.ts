import { expect, test, type Page } from '@playwright/test'
import { markDeletions } from '../src/domain/syncRecords'
import { joinOlder } from '../src/lib/store/foreignStore'
import type { StoredData } from '../src/lib/store/localStore'
import { openGuest } from './helpers'
import { Geraet, KernServer } from './syncKern'
import { USER, filledStore } from './syncServer'

/**
 * Fremdprüfung `cloud/p0-kontowechsel` b672f1e1: Zweitschrift je Fassung und Zusammenführen mit einem älteren Reiter.
 * Z1 ohne Browser (KYDON_NO_SERVER=1), Z2 mit Bau.
 */
type Lose = any
const JETZT = '2026-12-23T20:00:00.000Z'
const loesche = (d: StoredData, id: string, at: string): StoredData =>
  markDeletions(d, { ...d, athletes: d.athletes.map((a) => ({ ...a, workouts: a.workouts.filter((w) => w.id !== id), results: a.results.filter((r) => r.id !== id) })) }, at)

for (const [was, id] of [['Einheit', 'w1'], ['Messung', 'r1']] as const)
  for (const uhr of ['richtig', 'geht nach'] as const)
    test(`Z1 ${was}: auf einem anderen Gerät gelöscht (Uhr dort ${uhr}), der ältere Reiter gleicht ab: der neue Start holt sie nicht zurück`, async () => {
      const server = new KernServer()
      const a = await Geraet.neu(server, filledStore(), USER)
      await a.sync()
      const b = await Geraet.neu(server, null, USER)
      await b.sync()
      // Die eigene Zweitschrift des neueren Reiters, dann ist er zu.
      const eigen = a.data
      b.speicher.setItem('kydon.data.v1', JSON.stringify(loesche(b.data, id, uhr === 'richtig' ? JETZT : '2020-01-01T00:00:00.000Z')))
      await b.sync()
      // Der ältere Reiter auf A übernimmt die Löschung.
      await a.sync()
      const da = (d: StoredData) => JSON.stringify(d.athletes.map((x) => [x.workouts, x.results])).includes(`"${id}"`)
      expect(da(a.data), 'Ausgangslage: auf A gelöscht').toBe(false)
      const { data } = joinOlder(eigen, a.data, new Date().toISOString())
      const zurueck = da(data)
      a.speicher.setItem('kydon.data.v1', JSON.stringify(data))
      for (const g of [a, b, a]) await g.sync()
      console.log('  [Z1]', was, uhr, '| nach dem Zusammenführen wieder da:', zurueck, '| nach dem Abgleich auf A / B:', da(a.data), da(b.data))
      expect([zurueck, da(a.data), da(b.data)]).toEqual([false, false, false])
    })

const KEY = 'kydon.data.v1'
const stand = (page: Page): Promise<Lose> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), KEY)
const ablagen = (page: Page): Promise<Record<string, string>> =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ja) => { const r = indexedDB.open('kydon'); r.onsuccess = () => ja(r.result) })
    const s = db.transaction('snapshots').objectStore('snapshots')
    const [k, v] = await Promise.all([s.getAllKeys(), s.getAll()].map((r) => new Promise<unknown[]>((ja) => { r.onsuccess = () => ja(r.result) })))
    db.close()
    return Object.fromEntries(k.map((key, i) => [String(key), JSON.stringify(v[i])]))
  })

test('Z2 aktualisiert, dann eine Person gelöscht: ihre Angaben liegen danach in keiner Zweitschrift mehr', async ({ page }) => {
  test.skip(process.env.KYDON_NO_SERVER === '1', 'braucht den Bau')
  test.setTimeout(90_000)
  await openGuest(page)
  // Wie die vorige Fassung beide Orte hinterlässt: Bestand mit einer zweiten Person, dieselbe Zweitschrift unter dem alten Schlüssel.
  await page.goto('/manifest.webmanifest')
  await page.evaluate(async ([k]) => {
    const d = JSON.parse(localStorage.getItem(k)!)
    const zweite = { ...structuredClone(d.athletes[0]), id: '00000000-0000-4000-8000-0000000000b2', name: 'QPERSON', isSelf: false, notes: 'QNOTIZ' }
    const alt = { ...d, version: d.version - 1, athletes: [...d.athletes, zweite] }
    localStorage.setItem(k, JSON.stringify(alt))
    const db = await new Promise<IDBDatabase>((ja) => { const r = indexedDB.open('kydon'); r.onsuccess = () => ja(r.result) })
    const tx = db.transaction('snapshots', 'readwrite')
    tx.objectStore('snapshots').clear()
    tx.objectStore('snapshots').put({ savedAt: new Date().toISOString(), data: alt, ownership: { user: localStorage.getItem('kydon.sync.user'), pool: null, lastSyncedAt: null } }, 'current')
    await new Promise<void>((ja) => { tx.oncomplete = () => ja() })
    db.close()
  }, [KEY] as const)
  await page.goto('/tests/cooper_12min')
  await page.getByLabel(/^Distanz/).fill('3000')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(async () => JSON.stringify(await stand(page))).toContain('3000')
  expect(JSON.stringify(await stand(page)), 'Ausgangslage: beide Personen da').toContain('QPERSON')
  // Gelöscht wie über die Oberfläche: Person weg, Marke da; dann neu geladen und noch einmal etwas eingetragen.
  await page.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k)!)
    d.athletes = d.athletes.filter((a: { name: string }) => a.name !== 'QPERSON')
    d.deletions = [...(d.deletions ?? []), { area: 'person', id: '00000000-0000-4000-8000-0000000000b2', at: new Date().toISOString(), n: 1, gone: true }]
    localStorage.setItem(k, JSON.stringify(d))
  }, KEY)
  await page.goto('/tests/cooper_12min')
  await page.getByLabel(/^Distanz/).fill('3100')
  await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
  await expect.poll(async () => Object.values(await ablagen(page)).join(), { timeout: 20_000 }).toContain('3100')
  await page.waitForTimeout(3_000)
  const alle = await ablagen(page)
  const noch = Object.entries(alle).filter(([, v]) => v.includes('QPERSON') || v.includes('QNOTIZ')).map(([k]) => k)
  console.log('  [Z2] Ablagen:', Object.keys(alle), '| gelöschte Person noch in:', noch)
  expect(noch).toEqual([])
})

/**
 * Z3 Zufall über `joinOlder`: Der neuere Reiter sieht jedes Schreiben des älteren (wie `latest()`), der ältere sieht den neueren nie.
 * Buch je Wert: Was zuletzt eingetragen und von niemandem danach geändert oder gelöscht wurde, steht im Bestand oder in einer Sicherung.
 */
test('Z3 Zufall: kein Wert verschwindet, nichts Gelöschtes kommt zurück', () => {
  const LAEUFE = Number(process.env.KYDON_LAEUFE ?? 3000)
  const SAAT = Number(process.env.KYDON_SAAT ?? 1)
  const rot: string[] = []
  for (let lauf = 0; lauf < LAEUFE && rot.length < 6; lauf++) {
    let s = (SAAT + lauf) >>> 0
    const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
    let uhr = 0
    const jetzt = () => new Date(Date.UTC(2026, 11, 23, 10, 0, ++uhr)).toISOString()
    const start = filledStore()
    const g = [structuredClone(start), structuredClone(start)] as Lose[]
    const sicher: string[] = []
    /** Marke → gilt noch; Feldschlüssel → letzte Marke je Reiter. */
    const wer: Record<string, { marke: string; von: number; um: string; weg?: boolean }[]> = {}
    const spur: string[] = []
    let n = 0
    for (let i = 0; i < 9; i++) {
      const w = r() < 0.5 ? 0 : 1
      const d = g[w]
      const at = jetzt()
      const a = structuredClone(d.athletes[0])
      const marke = `M${++n}`
      const was = Math.floor(r() * 4)
      let schluessel = ''
      if (was === 0) {
        const id = `t${Math.floor(r() * 2)}-${w}`
        const day = `2026-12-0${1 + Math.floor(r() * 2)}`
        const alt = a.diary.find((e: Lose) => e.day === day)
        if (alt) Object.assign(alt, { note: marke, updatedAt: at })
        else a.diary.push({ id: `${id}-${day}`, day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, note: marke, sessions: [], createdAt: at, updatedAt: at })
        schluessel = `tag/${day}`
      } else if (was === 1) {
        const w1 = a.workouts.find((e: Lose) => e.id === 'w1')
        if (!w1) continue
        Object.assign(w1, { title: marke, updatedAt: at })
        schluessel = 'w1'
      } else if (was === 2) {
        a.workouts.push({ ...structuredClone(start.athletes[0].workouts[1]), id: `neu-${marke}`, title: marke, createdAt: at, updatedAt: at })
        schluessel = `neu-${marke}`
      } else {
        const weg = a.workouts[Math.floor(r() * a.workouts.length)]
        if (!weg) continue
        a.workouts = a.workouts.filter((e: Lose) => e !== weg)
        schluessel = weg.id
        ;(wer[schluessel] ??= []).push({ marke: '', von: w, um: at, weg: true })
      }
      if (was !== 3) (wer[schluessel] ??= []).push({ marke, von: w, um: at })
      spur.push(`${w ? 'alt' : 'neu'} ${was === 3 ? 'löscht' : marke} ${schluessel}`)
      g[w] = markDeletions(d, { ...d, athletes: [a] }, at) as Lose
      if (w === 1) {
        const { data, other } = joinOlder(g[0] as StoredData, g[1] as StoredData, at)
        g[0] = data as Lose
        if (other) sicher.push(JSON.stringify(other))
      }
    }
    const bestand = JSON.stringify(g[0].athletes.map((x: Lose) => [x.diary, x.workouts]))
    for (const [k, liste] of Object.entries(wer)) {
      const letzte = liste.at(-1)!
      if (letzte.weg) { if (letzte.von === 0 || !liste.some((e) => e.von === 0 && !e.weg)) if (JSON.stringify(g[0].athletes[0].workouts.map((x: Lose) => x.id)).includes(`"${k}"`)) rot.push(`Saat ${SAAT + lauf}: ${k} wieder da: ${spur.join('; ')}`) }
      // Der letzte Wert jedes Reiters, sofern derselbe Reiter ihn nicht ersetzt oder gelöscht hat und niemand danach löschte.
      for (const von of [0, 1]) {
        const eigen = liste.filter((e) => e.von === von).at(-1)
        if (!eigen || eigen.weg || liste.some((e) => e.weg && e.um > eigen.um)) continue
        // Bekannt (Z3a, eigener Fall unten): hier gelöscht, danach im älteren Reiter geändert.
        if (von === 1 && liste.some((e) => e.weg && e.von === 0)) continue
        // Hier danach geändert, und der hiesige Reiter hatte den älteren Wert schon gesehen: ersetzt.
        if (von === 1 && liste.some((e) => e.von === 0 && e.um > eigen.um)) continue
        if (!bestand.includes(`"${eigen.marke}"`) && !sicher.some((x) => x.includes(`"${eigen.marke}"`))) rot.push(`Saat ${SAAT + lauf}: ${eigen.marke} (${von ? 'alt' : 'neu'}, ${k}) nirgends: ${spur.join('; ')}`)
      }
    }
  }
  expect(rot).toEqual([])
})

test('Z3a hier gelöscht, danach im älteren Reiter noch bearbeitet: die spätere Eingabe steht im Bestand oder in einer Sicherung', () => {
  const start = filledStore()
  const neu = loesche(start, 'w1', '2026-12-23T10:00:00.000Z')
  const alt = structuredClone(start) as Lose
  Object.assign(alt.athletes[0].workouts.find((w: Lose) => w.id === 'w1'), { title: 'SPÄTER', updatedAt: '2026-12-23T11:00:00.000Z' })
  const { data, other } = joinOlder(neu, alt, '2026-12-23T11:00:01.000Z')
  expect(JSON.stringify([data, other])).toContain('SPÄTER')
})
