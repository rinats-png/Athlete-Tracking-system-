import { expect, test, type Page } from '@playwright/test'
import { withoutGone } from '../src/domain/gone'
import { markDeletions } from '../src/domain/syncRecords'
import { withEntered } from '../src/domain/unsent'
import { joinOlder } from '../src/lib/store/foreignStore'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { openGuest } from './helpers'
import { person } from './syncKern'
import { filledStore } from './syncServer'

/**
 * Gelöschtes geht auch aus den Zweitschriften der übrigen Fassungen (`gone.ts`, `backup.ts`),
 * und was nach einer Löschung noch eingetragen wurde, wird eine Sicherung (`foreignStore.ts`).
 */
type Lose = any
const FRUEH = '2026-12-23T09:00:00.000Z'
const SPAET = '2026-12-23T11:00:00.000Z'
const JETZT = '2026-12-23T12:00:00.000Z'
/** Ada mit einer Messung und zwei Einheiten, dazu Bea mit einer Messung. */
function zwei(): StoredData {
  const d = filledStore()
  const bea = { ...person('b2', 'Bea'), createdAt: '2026-01-01T00:00:00.000Z', results: [messung('rb', 2500, '2026-01-02T00:00:00.000Z')] } as StoredAthlete
  return { ...d, athletes: [...d.athletes, bea] }
}
const messung = (id: string, meter: number, at: string): Lose => ({ ...filledStore().athletes[0].results[0], id, createdAt: at, score: meter, values: { distance_m: meter } })
const ohnePerson = (d: StoredData, id: string, at: string) => markDeletions(d, { ...d, athletes: d.athletes.filter((a) => a.id !== id) }, at)
const ohneMessung = (d: StoredData, id: string, at: string) => markDeletions(d, { ...d, athletes: d.athletes.map((a) => (a.results.some((r) => r.id === id) ? { ...a, results: a.results.filter((r) => r.id !== id) } : a)) }, at)
const mitMessung = (d: StoredData, wer: string, r: Lose): StoredData => ({ ...d, athletes: d.athletes.map((a) => (a.id === wer ? { ...a, results: [...a.results, r] } : a)) })
const ids = (d: StoredData | null, wer: string) => d?.athletes.find((a) => a.id === wer)?.results.map((r) => r.id)

test.describe('Abschrift ohne Gelöschtes', () => {
  test('die gelöschte Person und die gelöschte Messung gehen, der Rest bleibt', () => {
    const now = ohneMessung(ohnePerson(zwei(), 'b2', FRUEH), 'r1', FRUEH)
    const left = withoutGone(zwei(), now)!
    expect(JSON.stringify(left)).not.toContain('Bea')
    expect(left.athletes.map((a) => [a.results.length, a.workouts.length])).toEqual([[0, 2]])
  })
  test('zurückgeholt: nichts geht', () => {
    const weg = ohneMessung(zwei(), 'r1', FRUEH)
    const wieder = markDeletions(weg, mitMessung(weg, weg.athletes[0].id, zwei().athletes[0].results[0]), SPAET)
    const copy = zwei()
    expect(withoutGone(copy, wieder)).toBe(copy)
  })
  test('nur die gelöschte Person stand darin: nichts bleibt übrig', () => {
    const now = ohnePerson(zwei(), 'b2', FRUEH)
    expect(withoutGone({ ...zwei(), athletes: zwei().athletes.slice(1) }, now)).toBeNull()
  })
  test('eine sehr alte Abschrift, der ganze Bereiche fehlen, stört nicht', () => {
    const now = ohnePerson(ohneMessung(zwei(), 'r1', FRUEH), 'b2', FRUEH)
    const alt = { athletes: zwei().athletes.map((a) => ({ id: a.id, name: a.name })), activeAthleteId: 'b2' } as Lose
    expect(withoutGone(alt, now)!.athletes.map((a) => a.id)).toEqual([zwei().athletes[0].id])
  })
})

test.describe('nach der Löschung noch eingetragen', () => {
  test('hier Bea gelöscht, dort danach für sie gemessen: sie bleibt gelöscht, nur die neue Messung wird eine Sicherung', () => {
    const { data, other } = joinOlder(ohnePerson(zwei(), 'b2', FRUEH), mitMessung(zwei(), 'b2', messung('neu', 2600, SPAET)), JETZT)
    expect(ids(data, 'b2')).toBeUndefined()
    expect(ids(other, 'b2')).toEqual(['neu'])
  })
  test('dort Bea gelöscht, hier danach für sie gemessen: ebenso', () => {
    const { data, other } = joinOlder(mitMessung(zwei(), 'b2', messung('neu', 2600, SPAET)), ohnePerson(zwei(), 'b2', FRUEH), JETZT)
    expect(ids(data, 'b2')).toBeUndefined()
    expect(ids(other, 'b2')).toEqual(['neu'])
  })
  test('hier gelöscht, dort seither unberührt: keine Sicherung', () => {
    expect(joinOlder(ohneMessung(ohnePerson(zwei(), 'b2', FRUEH), 'r1', FRUEH), zwei(), JETZT).other).toBeNull()
  })
  test('dort eine Einheit gelöscht, hier danach mit derselben Kennung neu importiert: sie bleibt', () => {
    const start = filledStore()
    const neu = { ...start, athletes: start.athletes.map((a) => ({ ...a, workouts: a.workouts.map((w) => ({ ...w, createdAt: SPAET, updatedAt: SPAET })) })) }
    const weg = markDeletions(start, { ...start, athletes: start.athletes.map((a) => ({ ...a, workouts: a.workouts.slice(1) })) }, FRUEH)
    expect(joinOlder(neu, weg, JETZT).data.athletes[0].workouts).toHaveLength(2)
  })
  test('dort den Körperwert eines Tages gelöscht, hier danach neu eingetragen: er bleibt', () => {
    const wert = (kg: number, at: string): Lose => ({ measuredOn: '2026-12-23', weightKg: kg, createdAt: at })
    const mit = (d: StoredData, w: Lose[]): StoredData => ({ ...d, athletes: d.athletes.map((a, i) => (i ? a : { ...a, biometrics: w })) })
    const start = mit(filledStore(), [wert(70, '2026-12-23T07:00:00.000Z')])
    const { data } = joinOlder(mit(start, [wert(71, SPAET)]), markDeletions(start, mit(start, []), FRUEH), JETZT)
    expect(data.athletes[0].biometrics.map((b: Lose) => b.weightKg)).toEqual([71])
  })
})

test.describe('Name, Notiz und Profil tragen keine Zeit', () => {
  const beaMit = (tu: (a: Lose) => void, d = zwei()) => { const n = structuredClone(d); tu(n.athletes.find((a) => a.id === 'b2')); return n }
  const alt = beaMit((a) => { a.notes = 'alt' })
  test('hat dieser Reiter die Person schon so gesehen, gibt es keine Sicherung; auch nicht bei nachgehender Uhr', () => {
    for (const at of [FRUEH, '2020-01-01T00:00:00.000Z']) {
      expect(joinOlder(ohnePerson(alt, 'b2', at), alt, JETZT, [alt]).other).toBeNull()
      expect(joinOlder(alt, ohnePerson(alt, 'b2', at), JETZT, [alt]).other).toBeNull()
    }
  })
  test('nur der Name geändert: er steht in der Sicherung; bei nachgehender Uhr daneben nur die neue Messung', () => {
    const neu = beaMit((a) => { a.name = 'Beatrix' }, mitMessung(alt, 'b2', messung('neu', 2600, SPAET)))
    const { other } = joinOlder(ohnePerson(alt, 'b2', '2020-01-01T00:00:00.000Z'), neu, JETZT, [alt])
    expect(other!.athletes[0].name).toBe('Beatrix')
    expect(ids(other, 'b2')).toEqual(['neu'])
  })
  test('nie gesehen: im Zweifel eine Sicherung', () => {
    expect(joinOlder(ohnePerson(alt, 'b2', FRUEH), alt, JETZT).other!.athletes[0].notes).toBe('alt')
  })
  test('die Sicherung wächst: spätere Angaben gelten, frühere bleiben', () => {
    const eins = joinOlder(ohnePerson(alt, 'b2', FRUEH), beaMit((a) => { a.notes = 'eins'; a.profile.constraints = 'Knie' }), JETZT).other!
    const zwei2 = joinOlder(ohnePerson(alt, 'b2', FRUEH), beaMit((a) => { a.notes = 'zwei' }), JETZT).other!
    const a = withEntered(eins, zwei2).athletes[0]
    expect([a.name, a.notes, a.profile.constraints]).toEqual(['Bea', 'zwei', 'Knie'])
  })
})

test('jedes Fenster löscht eine andere der beiden Personen: keine kommt zurück, und beide Löschungen gelten weiter', () => {
  const [ada] = zwei().athletes
  const { data } = joinOlder(ohnePerson(zwei(), 'b2', FRUEH), ohnePerson(zwei(), ada.id, SPAET), JETZT)
  expect(data.athletes.map((a) => [a.name, a.results.length])).toEqual([['', 0]])
  expect([ada.id, 'b2']).not.toContain(data.athletes[0].id)
  expect(data.activeAthleteId).toBe(data.athletes[0].id)
  expect(data.deletions.map((m) => [m.id, m.gone]).sort()).toEqual([[ada.id, true], ['b2', true]].sort())
})

const KEY = 'kydon.data.v1'
const abschrift = (page: Page, key: string): Promise<string> =>
  page.evaluate(async (key) => {
    const db = await new Promise<IDBDatabase>((ja) => { const r = indexedDB.open('kydon'); r.onsuccess = () => ja(r.result) })
    const get = db.transaction('snapshots').objectStore('snapshots').get(key)
    await new Promise<void>((ja) => { get.onsuccess = () => ja() })
    db.close()
    return JSON.stringify(get.result)
  }, key)

test('im Browser: aus der Zweitschrift der vorigen Fassung geht nur das Gelöschte, sie selbst bleibt', async ({ page }) => {
  test.skip(process.env.KYDON_NO_SERVER === '1', 'braucht den Bau')
  test.setTimeout(90_000)
  await openGuest(page)
  const messen = async (meter: number) => {
    await page.goto('/tests/cooper_12min')
    await page.getByLabel(/^Distanz/).fill(String(meter))
    await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), KEY)).toContain(String(meter))
  }
  await messen(3000)
  await messen(3100)
  await page.goto('/manifest.webmanifest')
  await page.evaluate(async (k) => {
    const d = JSON.parse(localStorage.getItem(k)!)
    const db = await new Promise<IDBDatabase>((ja) => { const r = indexedDB.open('kydon'); r.onsuccess = () => ja(r.result) })
    const tx = db.transaction('snapshots', 'readwrite')
    tx.objectStore('snapshots').put({ savedAt: '2026-12-01T00:00:00.000Z', data: { ...d, version: d.version - 1 } }, 'current')
    await new Promise<void>((ja) => { tx.oncomplete = () => ja() })
    db.close()
    const weg = d.athletes[0].results.find((r: { values: object }) => Object.values(r.values).includes(3000))
    d.athletes[0].results = d.athletes[0].results.filter((r: object) => r !== weg)
    d.athletes[0].deletions = [...(d.athletes[0].deletions ?? []), { area: 'results', id: weg.id, at: new Date().toISOString(), n: 1, gone: true }]
    localStorage.setItem(k, JSON.stringify(d))
  }, KEY)
  expect(await abschrift(page, 'current')).toContain('3000')
  await messen(3200)
  await expect.poll(() => abschrift(page, 'current')).not.toContain('3000')
  const left = JSON.parse(await abschrift(page, 'current'))
  expect([left.savedAt, left.data.athletes[0].results.map((r: Lose) => Object.values(r.values)[0])]).toEqual(['2026-12-01T00:00:00.000Z', [3100]])
})

for (const wann of ['daneben offen', 'erst beim nächsten Start'] as const)
  test(`im Browser: ${wann}; was im älteren Fenster für eine gelöschte Person noch kam, liegt in einer einzigen Sicherung`, async ({ page, context }) => {
    test.skip(process.env.KYDON_NO_SERVER === '1', 'braucht den Bau')
    test.setTimeout(90_000)
    await openGuest(page)
    const messen = async (meter: number) => {
      await page.goto('/tests/cooper_12min')
      await page.getByLabel(/^Distanz/).fill(String(meter))
      await page.getByRole('button', { name: 'Ergebnis speichern' }).click()
      await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), KEY)).toContain(String(meter))
    }
    await messen(3000)
    await page.goto('/manifest.webmanifest')
    const kennt = await page.evaluate((k) => {
      const d = JSON.parse(localStorage.getItem(k)!)
      const bea = { ...structuredClone(d.athletes[0]), id: '00000000-0000-4000-8000-0000000000b2', name: 'Bea', isSelf: false, results: [], createdAt: '2026-12-01T10:00:00.000Z' }
      localStorage.setItem(k, JSON.stringify({ ...d, deletions: [{ area: 'person', id: bea.id, at: new Date().toISOString(), n: 1, gone: true }] }))
      return { ...d, version: d.version - 1, athletes: [...d.athletes, bea] }
    }, KEY)
    await messen(3100)
    // Die eigene Zweitschrift kennt die Löschung, bevor das ältere Fenster schreibt.
    await page.waitForTimeout(2500)
    if (wann !== 'daneben offen') await page.goto('/manifest.webmanifest')
    const alt = await context.newPage()
    await alt.goto('/manifest.webmanifest')
    const listen = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.unsent.v1') ?? '[]') as { at: string }[])
    for (const n of [1, 2, 3]) {
      kennt.athletes[1].notes = `MARKE${n}`
      kennt.athletes[1].results.push({ ...kennt.athletes[0].results[0], id: `00000000-0000-4000-8000-00000000010${n}`, score: 2000 + n, values: { distance_m: 2000 + n }, performedAt: new Date().toISOString(), createdAt: new Date().toISOString() })
      await alt.evaluate(([k, d]) => localStorage.setItem(k, d), [KEY, JSON.stringify(kennt)])
      if (wann !== 'daneben offen') await page.goto('/')
      await expect.poll(async () => { const [c] = await listen(); return c ? abschrift(page, `unsent:${c.at}`) : '' }).toContain(`MARKE${n}`)
      if (wann !== 'daneben offen') await page.goto('/manifest.webmanifest')
    }
    const copies = await listen()
    expect(copies).toHaveLength(1)
    const [bea] = JSON.parse(await abschrift(page, `unsent:${copies[0].at}`)).athletes
    expect([bea.name, bea.results.length]).toEqual(['Bea', 3])
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).athletes.length, KEY)).toBe(1)
  })
