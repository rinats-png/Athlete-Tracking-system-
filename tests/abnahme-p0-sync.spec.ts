import { expect, test, type Browser, type Page } from '@playwright/test'
import type { StoredAthlete, StoredData } from '../src/lib/store/localStore'
import { mergeDocuments, sharedDocument, takeTheirs } from '../src/domain/syncMerge'
import { AT, FakeServer, athlete, blankStore, changeElsewhere, changeHere, device, doc, filledStore, ids, openRestore, syncRun, syncState, withResult, workout } from './syncServer'

/**
 * Gegenfälle G1–G15 der ersten unabhängigen Prüfung, vom gesicherten
 * Arbeitsstand übernommen und an den heutigen Abgleich angepasst.
 *
 * Geändert ist nur der Weg: der gemeinsame nachgestellte Server mit
 * Revisionen (`syncServer.ts`), die Vorschau beim Zurückspielen und die
 * Drei-Wege-Zusammenführung statt `mergeConflict`. Was am Ende gelten muss,
 * ist unverändert oder strenger.
 *
 * Nachgestellter Server: belegt die Entscheidungen der App, nicht das
 * Verhalten der echten Datenbank.
 */

/** Eine Exportdatei einlesen und die Vorauswahl der Vorschau übernehmen (nichts von Hand angekreuzt). */
async function restore(page: Page, data: StoredData) {
  await openRestore(page, data)
  const apply = page.getByTestId('restore-apply')
  if (await apply.isEnabled()) await apply.click()
}

test.beforeEach(() => { test.setTimeout(150_000) })
const T = (min: number) => new Date(Date.now() + min * 60_000).toISOString()
const day0 = new Date().toLocaleDateString('sv')
const diary = (id: string, patch: object, at = AT) => ({ id, day: day0, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: at, ...patch }) as unknown as StoredAthlete['diary'][number]
const session = (id: string) => ({ id, kind: 'strength', durationMin: 60, rpe: 7, note: 'Einheit' })
const editW1 = (at: string) => (a: StoredAthlete) => ({ workouts: a.workouts.map((w) => (w.id === 'w1' ? { ...w, title: 'Ergaenzt', updatedAt: at } : w)) })
const del = (page: Page) => page.getByRole('button', { name: /löschen: Erste Einheit/i }).first().click()

async function pair(browser: Browser, store = filledStore(), second = store) {
  const server = new FakeServer()
  const a = await device(browser, server, store)
  await syncRun(a.page)
  const b = await device(browser, server, second)
  await syncRun(b.page)
  return { server, a: a.page, b: b.page }
}

test('G1 geloescht auf A, DANACH auf B geaendert: Aenderung bleibt oder es wird gemeldet', async ({ browser }) => {
  const { a, b } = await pair(browser)
  await a.goto('/training'); await del(a)
  await expect.poll(async () => (await athlete(a)).workouts.length).toBe(1)
  await syncRun(a, '/training')
  await changeHere(b, editW1(T(0)))
  await syncRun(b)
  expect((await athlete(b)).workouts.map((w) => w.title)).toContain('Ergaenzt')
})

test('G2 auf A geloescht (noch nicht oben), danach auf B geaendert und hochgeladen, dann A', async ({ browser }) => {
  const { a, b } = await pair(browser)
  await a.goto('/training'); await del(a)
  await expect.poll(async () => (await athlete(a)).workouts.length).toBe(1)
  await changeHere(b, editW1(T(0)))
  await syncRun(b)
  await syncRun(a, '/training'); await syncRun(b)
  expect((await athlete(b)).workouts.map((w) => w.title)).toContain('Ergaenzt')
})

test('G3 derselbe Tag auf zwei Geraeten neu angelegt, dann auf A weitergeschrieben', async ({ browser }) => {
  const { a, b } = await pair(browser)
  await changeHere(b, () => ({ diary: [diary('dB', { sessions: [session('sB')], note: 'Notiz B' }, T(0))] }))
  await a.goto('/tagebuch')
  const weight = a.getByLabel(/^Gewicht|Körpergewicht/).first()
  await weight.fill('80'); await weight.blur()
  await expect.poll(async () => (await athlete(a)).diary.length).toBe(1)
  await syncRun(b); await syncRun(a, '/tagebuch')
  await weight.fill('81'); await weight.blur()
  await expect.poll(async () => (await athlete(a)).diary.some((d) => d.weightKg === 81)).toBe(true)
  await syncRun(a, '/tagebuch'); await syncRun(b)
  const ende = (await athlete(b)).diary
  expect(ende.flatMap((d) => d.sessions)).toHaveLength(1)
  expect(ende.some((d) => d.weightKg === 81) || (await syncState(b)).conflicts.length > 0, '81 kg angekommen oder gefragt').toBe(true)
})

test('G4 ohne Einwilligung: Schlaf auf A, Gewicht auf B am selben Eintrag', async ({ browser }) => {
  const s = filledStore(); s.athletes[0].diary = [diary('d1', { weightKg: 80, sleepHours: 7.5, stress: 3 })]
  const { a, b } = await pair(browser, s)
  // B kennt den Schlafwert nicht (neues Geraet): wie vom Server geholt.
  await changeHere(b, () => ({ diary: [diary('d1', { weightKg: 81 }, T(0))] }))
  await syncRun(b); await syncRun(a)
  const d = (await athlete(a)).diary[0]
  expect(d.weightKg).toBe(81); expect(d.sleepHours).toBe(7.5)
})

test('G5 zwei Ergaenzungen am selben Tageseintrag', async ({ browser }) => {
  const s = filledStore(); s.athletes[0].diary = [diary('d1', { note: 'x' })]
  const { a, b } = await pair(browser, s)
  await changeHere(a, (x) => ({ diary: x.diary.map((d) => ({ ...d, weightKg: 80, updatedAt: T(-2) })) }))
  await changeHere(b, (x) => ({ diary: x.diary.map((d) => ({ ...d, sessions: [session('sB')] as never, updatedAt: T(-1) })) }))
  await syncRun(b); await syncRun(a); await syncRun(b)
  const d = (await athlete(a)).diary[0]
  expect(d.weightKg).toBe(80); expect(d.sessions).toHaveLength(1)
})

test('G6 Training mit Tagebuch-Einheit geloescht: Einheit auch auf B weg', async ({ browser }) => {
  const s = filledStore(); s.athletes[0].diary = [diary('d1', { day: '2026-12-01', weightKg: 80, sessions: [session('sA')] })]
  s.athletes[0].workouts[0] = { ...s.athletes[0].workouts[0], diarySessionId: 'sA', durationMin: 60, rpe: 7 }
  // B holt den Bestand aus dem Konto. Bekäme es ihn fertig hingestellt, gälten beide Eingaben als unabhängig, und es würde gefragt (T4).
  const { a, b } = await pair(browser, s, blankStore())
  await a.goto('/training'); await del(a)
  await expect.poll(async () => (await athlete(a)).workouts.length).toBe(1)
  await syncRun(a, '/training'); await syncRun(b)
  expect((await athlete(b)).workouts).toHaveLength(1)
  expect((await athlete(b)).diary[0].sessions).toHaveLength(0)
})

test('G7 Athlet auf A geloescht, auf B danach gemessen: Messung bleibt oder es wird gemeldet', async ({ browser }) => {
  const s = filledStore(); s.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false })
  const { server, b } = await pair(browser, s)
  server.bury('b2')
  await b.evaluate(() => { const d = JSON.parse(localStorage.getItem('kydon.data.v1')!); const x = d.athletes[1]; x.results.push({ ...x.results[0], id: 'spaeter', performedAt: new Date().toISOString() }); localStorage.setItem('kydon.data.v1', JSON.stringify(d)) })
  await syncRun(b)
  const n = await b.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes.length)
  expect(n).toBe(2)
})

test('G8 Ergebnis auf A geloescht, B hat nur etwas anderes ergaenzt: beide Antworten', async () => {
  const base = filledStore().athletes[0]
  const shared = sharedDocument(base)
  const A = { ...base, results: [], deletions: [{ area: 'results', id: 'r1', at: AT, n: 1, gone: true }] } as StoredAthlete
  const B = { ...base, ...withResult(base, 'r3') } as StoredAthlete
  // Egal, welche Seite das hiesige Geraet ist: r1 bleibt geloescht, r3 bleibt, niemand wird gefragt.
  for (const [own, there] of [[A, B], [B, A]]) {
    const m = mergeDocuments(own, there, shared)
    expect([ids(m.local.results), ids(m.server.results), m.conflicts]).toEqual([['r3'], ['r3'], []])
  }
  // Dort geaendert, hier geloescht: nichts verschwindet still, es wird gefragt.
  const edited = { ...base, results: [{ ...base.results[0], score: 3100 }] } as StoredAthlete
  const m = mergeDocuments(A, edited, shared)
  expect([ids(m.server.results), m.conflicts.map((c) => [c.area, c.id, c.mineGone])]).toEqual([['r1'], [['results', 'r1', true]]])
  expect(takeTheirs(m.conflicts[0], undefined)).toMatchObject({ score: 3100 })
  // Eine Einwilligung, die nur dort steht, kommt an.
  const eq = mergeDocuments(base, { ...base, consent: { grantedAt: AT, grantedBy: 'x', forMinor: false, withdrawnAt: null } }, shared)
  expect(eq.local.consent.grantedAt).toBe(AT)
  // Zwei Gewichte am selben Tag: beide bleiben sichtbar, bis jemand entscheidet.
  const w = (id: string, kg: number) => ({ id, measuredOn: '2026-12-20', bodyWeightKg: kg, bodyFatPercent: null, restingHr: null, createdAt: AT }) as StoredAthlete['biometrics'][number]
  const two = mergeDocuments({ ...base, biometrics: [w('a', 80)] }, { ...base, biometrics: [w('b', 81)] }, shared)
  expect([two.local.biometrics[0].bodyWeightKg, two.server.biometrics[0].bodyWeightKg, two.conflicts.length]).toEqual([80, 81, 1])
})

for (const keep of ['local', 'server'] as const)
  // Die beiden neuen Messungen tragen verschiedene Zeitpunkte: gleiche gelten heute mit Absicht als Doppel.
  test(`G9 Knopf ${keep} nach echtem Loeschen gegen Aendern, drei Runden`, async ({ browser }) => {
    const { server, a, b } = await pair(browser)
    await changeHere(a, (d) => ({ ...withResult(d, 'rA2'), name: 'A', biometrics: [{ id: 'mA', measuredOn: '2026-12-10', bodyWeightKg: 80, bodyFatPercent: 11, restingHr: 50, createdAt: AT }] }))
    await changeHere(b, (d) => ({ ...withResult(d, 'rB3'), name: 'B', workouts: [...d.workouts, { ...workout('wB', 'Neu B'), updatedAt: T(0) }] }))
    await syncRun(a); await syncRun(b, '/profil')
    expect((await syncState(b)).conflicts).toEqual(['athlete-1'])
    await b.getByTestId(`conflict-keep-${keep}`).click()
    await expect.poll(async () => (await syncState(b)).conflicts).toEqual([])
    await syncRun(b); await syncRun(a); await syncRun(b)
    for (const p of [a, b]) {
      const x = await athlete(p)
      expect(ids(x.results)).toEqual(['r1', 'rA2', 'rB3']); expect(ids(x.workouts)).toEqual(['w1', 'w2', 'wB']); expect(x.name).toBe(keep === 'local' ? 'B' : 'A')
      expect(x.biometrics.map((m) => m.bodyWeightKg)).toEqual([80])
      expect((await syncState(p)).conflicts).toEqual([])
    }
    expect((await athlete(a)).biometrics[0].bodyFatPercent, 'nur auf A').toBe(11)
    expect(ids(doc(server).results)).toEqual(['r1', 'rA2', 'rB3'])
  })

test('G10 Zurueckspielen auf A, B arbeitet weiter: nichts verschwindet', async ({ browser }) => {
  const { server, a, b } = await pair(browser)
  await changeHere(b, (d) => ({ ...withResult(d, 'r2'), workouts: [...d.workouts, { ...workout('w3', 'Neu'), updatedAt: T(0) }] }))
  await syncRun(b); await syncRun(a, '/profil')
  await restore(a, filledStore())
  // Damals ersetzte die Datei den Bestand und es entstand ein Konflikt; heute darf dabei gar nichts verschwinden.
  expect(ids((await athlete(a)).results)).toEqual(['r1', 'r2'])
  expect((await syncState(a)).conflicts).toEqual([])
  await syncRun(a); await syncRun(b)
  for (const p of [a, b]) { expect(ids((await athlete(p)).results)).toEqual(['r1', 'r2']); expect(ids((await athlete(p)).workouts)).toEqual(['w1', 'w2', 'w3']) }
  expect(ids(doc(server).results)).toEqual(['r1', 'r2'])
})

test('G11 Zurueckspielen und sofort danach (vor dem Abgleich) auf A geloescht', async ({ browser }) => {
  const { a, b } = await pair(browser)
  await syncRun(a, '/profil')
  await restore(a, filledStore())
  await a.waitForTimeout(500)
  await a.goto('/training'); await del(a)
  await syncRun(a, '/training'); await syncRun(b)
  expect(ids((await athlete(b)).workouts)).toEqual(['w2'])
})

test('G12 Dokument vom Konto nicht lesbar: neues Geraet sagt es', async ({ browser }) => {
  const server = new FakeServer()
  const a = await device(browser, server, filledStore()); await syncRun(a.page)
  changeElsewhere(server, (d) => ({ results: [...d.results, { id: 'kaputt' }] as never }))
  const b = await device(browser, server, blankStore()); await syncRun(b.page, '/profil')
  expect((await athlete(b.page)).results.length > 0 || (await b.page.getByTestId('sync-attention').count()) > 0).toBe(true)
})

test('G13 falsch gehende Uhr: spaetere Aenderung auf B (Uhr 1 h nach) gegen fruehere auf A', async ({ browser }) => {
  const { a, b } = await pair(browser)
  await changeHere(a, (x) => ({ workouts: x.workouts.map((w) => (w.id === 'w1' ? { ...w, title: 'A frueher', updatedAt: T(0) } : w)) }))
  await syncRun(a)
  await changeHere(b, (x) => ({ workouts: x.workouts.map((w) => (w.id === 'w1' ? { ...w, title: 'B spaeter', updatedAt: T(-60) } : w)) }))
  await syncRun(b)
  const t = (await athlete(b)).workouts.find((w) => w.id === 'w1')!.title
  expect(t).toBe('B spaeter')
})

test('G14 Zurueckspielen nach bewusstem Loeschen: Eintrag kommt nicht still auf B und Server zurueck', async ({ browser }) => {
  const { a, b } = await pair(browser)
  await a.goto('/training'); await del(a)
  await syncRun(a, '/profil'); await syncRun(b)
  expect(ids((await athlete(b)).workouts)).toEqual(['w2'])
  await restore(a, filledStore())
  await a.waitForTimeout(1500)
  await expect(a.getByTestId('restore-deleted'), 'die Vorschau nennt das Geloeschte').toHaveAttribute('data-count', '1')
  await syncRun(a); await syncRun(b)
  expect(ids((await athlete(b)).workouts)).toEqual(['w2'])
})

test('G15 dieselbe Messung auf beiden Seiten geaendert: beide Fassungen sichtbar', async ({ browser }) => {
  const { server, a, b } = await pair(browser)
  const set = (v: number) => (d: StoredAthlete) => ({ results: d.results.map((r) => ({ ...r, score: v, values: { distance_m: v } })) })
  await changeHere(a, set(3100)); await syncRun(a)
  await changeHere(b, set(3200)); await syncRun(b, '/profil')
  await b.getByTestId('conflict-keep-local').waitFor()
  const text = await b.getByTestId('sync-panel').innerText()
  await b.getByTestId('conflict-keep-local').click()
  await expect.poll(() => (doc(server).results[0] as { score: number }).score).toBe(3200)
  expect(/3[.]?100/.test(text) && /3[.]?200/.test(text)).toBe(true)
})
