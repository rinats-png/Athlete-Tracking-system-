import { expect as base, test, type Browser, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { parseStoredData } from '../src/lib/store/schema'
import type { StoredAthlete, StoredData, StoredWorkout } from '../src/lib/store/localStore'
import { AT, FakeServer, athlete, blankStore, changeElsewhere, changeHere, device, doc, filledStore, ids, openRestore, syncRun, syncState, withResult, workout } from './syncServer'

/**
 * Zwei Geräte, ein Konto — die Fälle der unabhängigen Abnahme (G1–G15) und
 * was dazugehört: Gegenüberstellung, Pläne, Wiederherstellen, Warteschlange.
 *
 * Gegen den gefälschten Server aus `syncServer.ts`: das belegt die
 * Entscheidungen der App, nicht das Verhalten der echten Datenbank.
 */

/** Auch eine Entscheidung zieht mehrere Anfragen nacheinander nach sich: unter Last mehr als die üblichen 5 s. */
const expect = base.configure({ timeout: 30_000 })

test.beforeEach(() => { test.setTimeout(400_000) })

/** 7,5 h Schlaf als Wert. Der blosse Text «7.5» steht zufällig auch in Zeitstempeln wie «…:07.552Z». */
const SCHLAF = /[:[,]"?7\.5\b/

const T = (min: number) => new Date(Date.now() + min * 60_000).toISOString()
const day0 = new Date().toLocaleDateString('sv')
const diary = (id: string, patch: object, at = AT) => ({ id, day: day0, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: AT, updatedAt: at, ...patch }) as unknown as StoredAthlete['diary'][number]
const session = (id: string) => ({ id, kind: 'strength', durationMin: 60, rpe: 7, note: 'Einheit' })
const editW1 = (title: string, at: string) => (a: StoredAthlete) => ({ workouts: a.workouts.map((w) => (w.id === 'w1' ? { ...w, title, updatedAt: at } : w)) })
const setScore = (v: number) => (d: StoredAthlete) => ({ results: d.results.map((r) => ({ ...r, score: v, values: { distance_m: v } })) }) as unknown as Partial<StoredAthlete>
const deleteFirst = (page: Page) => page.getByRole('button', { name: /löschen: Erste Einheit/i }).first().click()
const titles = (a: StoredAthlete) => a.workouts.map((w) => w.title).sort()
const allAthletes = (page: Page): Promise<StoredAthlete[]> => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1')!).athletes)

async function pair(browser: Browser, store = filledStore(), second = store) {
  const server = new FakeServer()
  const a = await device(browser, server, store)
  await syncRun(a.page)
  const b = await device(browser, server, second)
  await syncRun(b.page)
  return { server, a: a.page, b: b.page }
}

test.describe('Löschen gegen Ändern', () => {
  for (const choice of ['local', 'server'] as const) {
    test(`G1 gelöscht auf A, danach auf B geändert: es wird gefragt, Antwort «${choice}»`, async ({ browser }) => {
      const { server, a, b } = await pair(browser)
      await a.goto('/training')
      await deleteFirst(a)
      await expect.poll(async () => (await athlete(a)).workouts.length).toBe(1)
      await syncRun(a, '/training')
      await changeHere(b, editW1('Ergaenzt', T(0)))
      await syncRun(b, '/profil')
      expect(titles(await athlete(b))).toContain('Ergaenzt')
      await expect(b.getByTestId('sync-status')).toHaveAttribute('data-state', 'conflicts')
      await expect(b.getByTestId('conflict')).toContainText('Auf dem anderen Gerät gelöscht')
      await b.getByTestId(`conflict-keep-${choice}`).click()
      await expect.poll(async () => (await syncState(b)).conflicts).toEqual([])
      await syncRun(b)
      await syncRun(a)
      const expected = choice === 'local' ? ['Ergaenzt', 'Zweite Einheit'] : ['Zweite Einheit']
      expect(titles(await athlete(b))).toEqual(expected)
      expect(titles(await athlete(a))).toEqual(expected)
      expect(server.live('workout')).toHaveLength(expected.length)
    })
  }

  test('G2 auf A gelöscht (noch nicht oben), danach auf B geändert und hochgeladen, dann A', async ({ browser }) => {
    const { a, b } = await pair(browser)
    // Die Löschung bleibt zunächst auf A liegen: ohne Abgleich.
    await a.evaluate(() => localStorage.setItem('kydon.sync.enabled', 'off'))
    await a.goto('/training')
    await deleteFirst(a)
    await expect.poll(async () => (await athlete(a)).workouts.length).toBe(1)
    await changeHere(b, editW1('Ergaenzt', T(0)))
    await syncRun(b)
    await a.evaluate(() => localStorage.setItem('kydon.sync.enabled', 'on'))
    await syncRun(a, '/profil')
    await syncRun(b)
    expect(titles(await athlete(b))).toContain('Ergaenzt')
    expect((await syncState(a)).conflicts, 'A fragt').toEqual(['athlete-1'])
    await expect(a.getByTestId('conflict')).toContainText('Auf diesem Gerät gelöscht')
    // «Andere Version»: der geänderte Eintrag kommt zurück.
    await a.getByTestId('conflict-keep-server').click()
    await expect.poll(async () => titles(await athlete(a))).toEqual(['Ergaenzt', 'Zweite Einheit'])
    await syncRun(a)
    await syncRun(b)
    expect(titles(await athlete(b))).toEqual(['Ergaenzt', 'Zweite Einheit'])
  })

  test('G6 Training mit Tagebucheinheit gelöscht: die Einheit ist auch auf B weg', async ({ browser }) => {
    const s = filledStore()
    s.athletes[0].diary = [diary('d1', { day: '2026-12-01', weightKg: 80, sessions: [session('sA')] })]
    s.athletes[0].workouts[0] = { ...s.athletes[0].workouts[0], diarySessionId: 'sA', durationMin: 60, rpe: 7 }
    // B holt den Bestand aus dem Konto. Bekäme es ihn fertig hingestellt, gälten beide Eingaben als unabhängig, und es würde gefragt (T4).
    const { a, b } = await pair(browser, s, blankStore())
    await a.goto('/training')
    await deleteFirst(a)
    await expect.poll(async () => (await athlete(a)).workouts.length).toBe(1)
    await syncRun(a, '/training')
    await syncRun(b)
    expect((await athlete(b)).workouts).toHaveLength(1)
    expect((await athlete(b)).diary[0].sessions).toHaveLength(0)
    expect((await athlete(b)).diary[0].weightKg).toBe(80)
  })

  for (const choice of ['local', 'server'] as const) {
    test(`G7 Athlet auf A gelöscht, auf B danach gemessen: er bleibt, bis jemand entscheidet (${choice})`, async ({ browser }) => {
      const s = filledStore()
      s.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false })
      const { server, b } = await pair(browser, s)
      server.bury('b2')
      await b.evaluate(() => {
        const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
        const x = d.athletes[1]
        x.results.push({ ...x.results[0], id: 'spaeter', performedAt: new Date().toISOString() })
        localStorage.setItem('kydon.data.v1', JSON.stringify(d))
      })
      await syncRun(b, '/profil')
      expect(ids(await allAthletes(b))).toEqual(['athlete-1', 'b2'])
      expect((await syncState(b)).conflicts).toEqual(['b2'])
      await b.getByTestId(`conflict-keep-${choice}`).click()
      await expect.poll(async () => (await syncState(b)).conflicts).toEqual([])
      await syncRun(b)
      const row = server.documents.find((d) => d.athlete_id === 'b2')!
      if (choice === 'server') {
        expect(ids(await allAthletes(b))).toEqual(['athlete-1'])
        expect(row.deleted_at).not.toBeNull()
      } else {
        expect(ids((await allAthletes(b)).find((x) => x.id === 'b2')!.results)).toEqual(['r1', 'spaeter'])
        expect(row.deleted_at).toBeNull()
        expect(ids((row.document as StoredAthlete).results)).toEqual(['r1', 'spaeter'])
        expect(server.live('workout').filter((r) => r.athlete_id === 'b2')).toHaveLength(2)
      }
    })
  }

  test('ein unveränderter Athlet verschwindet mit, ohne Frage', async ({ browser }) => {
    const s = filledStore()
    s.athletes.push({ ...filledStore().athletes[0], id: 'b2', name: 'Bea', isSelf: false })
    const { server, b } = await pair(browser, s)
    server.bury('b2')
    await syncRun(b)
    expect(ids(await allAthletes(b))).toEqual(['athlete-1'])
    expect((await syncState(b)).conflicts).toEqual([])
  })
})

test.describe('Derselbe Tag auf zwei Geräten', () => {
  test('G3 beide legen den Tag an, danach schreibt A weiter: ein Tag, nichts geht verloren', async ({ browser }) => {
    const { server, a, b } = await pair(browser)
    await changeHere(b, () => ({ diary: [diary('dB', { sessions: [session('sB')], note: 'Notiz B' }, T(0))] }))
    await a.goto('/tagebuch')
    const weight = a.getByLabel(/^Gewicht|Körpergewicht/).first()
    await weight.fill('80')
    await weight.blur()
    await expect.poll(async () => (await athlete(a)).diary.length).toBe(1)
    await syncRun(b)
    await syncRun(a, '/tagebuch')
    await weight.fill('81')
    await weight.blur()
    await expect.poll(async () => (await athlete(a)).diary.some((d) => d.weightKg === 81)).toBe(true)
    await syncRun(a, '/tagebuch')
    await syncRun(b)
    for (const p of [a, b]) {
      const days = (await athlete(p)).diary
      expect(days).toHaveLength(1)
      expect(days[0]).toMatchObject({ weightKg: 81, note: 'Notiz B', sessions: [{ id: 'sB' }] })
    }
    expect(server.live('diary')).toHaveLength(1)
  })

  for (const keep of ['local', 'server'] as const)
    test(`beide legen den Tag mit verschiedenem Gewicht an, B entscheidet «${keep}»: A wird nicht noch einmal gefragt`, async ({ browser }) => {
      const { server, a, b } = await pair(browser)
      await changeHere(a, () => ({ diary: [diary('zA', { weightKg: 80 }, T(-2))] }))
      await syncRun(a)
      await changeHere(b, () => ({ diary: [diary('aB', { weightKg: 81 }, T(-1))] }))
      await syncRun(b, '/profil')
      await b.getByTestId(`conflict-keep-${keep}`).click()
      await expect.poll(async () => (await syncState(b)).conflicts).toEqual([])
      await syncRun(b)
      await syncRun(a)
      await syncRun(b)
      for (const p of [a, b]) {
        expect((await syncState(p)).conflicts).toEqual([])
        expect((await athlete(p)).diary.map((d) => [d.id, d.weightKg])).toEqual([['zA', keep === 'local' ? 81 : 80]])
      }
      // Es bleibt die Zeile, die im Konto schon stand.
      expect(server.live('diary').map((r) => r.entry_id)).toEqual(['zA'])
    })

  test('G4 ohne Einwilligung: Schlaf bleibt auf A, das Gewicht von B kommt dazu', async ({ browser }) => {
    const s = filledStore()
    s.athletes[0].diary = [diary('d1', { weightKg: 80, sleepHours: 7.5, stress: 3 })]
    const { server, a, b } = await pair(browser, s)
    await changeHere(b, () => ({ diary: [diary('d1', { weightKg: 81 }, T(0))] }))
    await syncRun(b)
    await syncRun(a)
    expect((await athlete(a)).diary[0]).toMatchObject({ weightKg: 81, sleepHours: 7.5, stress: 3 })
    expect(JSON.stringify(server.live('diary')[0].payload)).not.toMatch(SCHLAF)
    const dort = server.live('diary')[0].payload as Record<string, unknown>
    for (const feld of ['sleepHours', 'sleepQuality', 'energy', 'stress', 'soreness']) expect(dort[feld] ?? null, feld).toBeNull()
  })

  test('G5 zwei Ergänzungen am selben Tageseintrag: beide bleiben, ohne Frage', async ({ browser }) => {
    const s = filledStore()
    s.athletes[0].diary = [diary('d1', { note: 'x' })]
    const { a, b } = await pair(browser, s)
    await changeHere(a, (x) => ({ diary: x.diary.map((d) => ({ ...d, weightKg: 80, updatedAt: T(-2) })) }))
    await changeHere(b, (x) => ({ diary: x.diary.map((d) => ({ ...d, sessions: [session('sB')] as never, updatedAt: T(-1) })) }))
    await syncRun(b)
    await syncRun(a)
    await syncRun(b)
    for (const p of [a, b]) {
      expect((await athlete(p)).diary[0]).toMatchObject({ weightKg: 80, sessions: [{ id: 'sB' }], note: 'x' })
      expect((await syncState(p)).conflicts).toEqual([])
    }
  })
})

test.describe('Gegenüberstellen und entscheiden', () => {
  for (const keep of ['local', 'server'] as const)
    test(`G9 «${keep}» bei verschiedenem Namen: alles Übrige bleibt von beiden, drei Runden`, async ({ browser }) => {
      const { server, a, b } = await pair(browser)
      await changeHere(a, (d) => ({ ...withResult(d, 'rA'), name: 'A', results: [...d.results, { ...d.results[0], id: 'rA', score: 3001 }], biometrics: [{ id: 'mA', measuredOn: '2026-12-10', bodyWeightKg: 80, bodyFatPercent: 11, restingHr: 50, createdAt: AT }] }))
      await changeHere(b, (d) => ({ name: 'B', results: [...d.results, { ...d.results[0], id: 'rB', score: 3002 }], workouts: [...d.workouts, { ...workout('wB', 'Neu B'), updatedAt: T(0) }] }))
      await syncRun(a)
      await syncRun(b, '/profil')
      expect((await syncState(b)).conflicts).toEqual(['athlete-1'])
      await b.getByTestId(`conflict-keep-${keep}`).click()
      await expect.poll(async () => (await syncState(b)).conflicts).toEqual([])
      await syncRun(b)
      await syncRun(a)
      await syncRun(b)
      for (const p of [a, b]) {
        const x = await athlete(p)
        expect(ids(x.results)).toEqual(['r1', 'rA', 'rB'])
        expect(ids(x.workouts)).toEqual(['w1', 'w2', 'wB'])
        expect(x.name).toBe(keep === 'local' ? 'B' : 'A')
        expect(x.biometrics.map((m) => m.bodyWeightKg)).toEqual([80])
        expect((await syncState(p)).conflicts).toEqual([])
      }
      expect((await athlete(a)).biometrics[0].bodyFatPercent, 'nur auf A').toBe(11)
      expect(ids(doc(server).results)).toEqual(['r1', 'rA', 'rB'])
    })

  test('G13 eine falsch gehende Uhr entscheidet nichts: beide Fassungen bleiben, es wird gefragt', async ({ browser }) => {
    const { server, a, b } = await pair(browser)
    await changeHere(a, editW1('A frueher', T(0)))
    await syncRun(a)
    await changeHere(b, editW1('B spaeter', T(-60)))
    await syncRun(b, '/profil')
    expect(titles(await athlete(b))).toContain('B spaeter')
    expect((server.series.find((r) => r.entry_id === 'w1')!.payload as StoredWorkout).title).toBe('A frueher')
    const text = await b.getByTestId('sync-panel').innerText()
    expect(text).toContain('A frueher')
    expect(text).toContain('B spaeter')
  })

  test('G15 dieselbe Messung auf beiden Seiten geändert: beide Werte stehen da', async ({ browser }) => {
    const { server, a, b } = await pair(browser)
    await changeHere(a, setScore(3100))
    await syncRun(a)
    await changeHere(b, setScore(3200))
    await syncRun(b, '/profil')
    const panel = b.getByTestId('sync-panel')
    await expect(panel).toContainText(/3[.’'\s]?100/)
    await expect(panel).toContainText(/3[.’'\s]?200/)
    await expect(b.getByRole('button', { name: 'Meine Version verwenden' })).toBeVisible()
    await expect(b.getByRole('button', { name: 'Andere Version verwenden' })).toBeVisible()
    await b.getByTestId('conflict-keep-local').click()
    await expect.poll(() => (doc(server).results[0] as { score: number }).score).toBe(3200)
    await syncRun(a)
    expect((await athlete(a)).results.map((r) => r.score)).toEqual([3200])
  })

  test('«Beide behalten»: zwei Einträge, auf allen Geräten dieselben', async ({ browser }) => {
    const { a, b } = await pair(browser)
    await changeHere(a, setScore(3100))
    await syncRun(a)
    await changeHere(b, setScore(3200))
    await syncRun(b, '/profil')
    await b.getByTestId('conflict-keep-both').click()
    await expect.poll(async () => (await syncState(b)).conflicts).toEqual([])
    await syncRun(b)
    await syncRun(a)
    for (const p of [a, b]) expect((await athlete(p)).results.map((r) => r.score).sort()).toEqual([3100, 3200])
    expect(ids((await athlete(a)).results)).toEqual(ids((await athlete(b)).results))
  })

  test('ein Körperwert: «Beide behalten» fehlt, wo es keinen Sinn ergibt', async ({ browser }) => {
    const { a, b } = await pair(browser)
    const kg = (id: string, v: number) => () => ({ biometrics: [{ id, measuredOn: '2026-12-10', bodyWeightKg: v, bodyFatPercent: null, restingHr: null, createdAt: AT }] }) as unknown as Partial<StoredAthlete>
    await changeHere(a, kg('mA', 80))
    await syncRun(a)
    await changeHere(b, kg('mB', 81))
    await syncRun(b, '/profil')
    await expect(b.getByTestId('conflict')).toHaveCount(1)
    await expect(b.getByTestId('conflict-keep-both')).toHaveCount(0)
    await b.getByTestId('conflict-keep-server').click()
    await expect.poll(async () => (await athlete(b)).biometrics.map((m) => m.bodyWeightKg)).toEqual([80])
  })

  test('G12 ein unlesbares Dokument im Konto: das neue Gerät sagt es und überschreibt nichts', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page)
    changeElsewhere(server, (d) => ({ results: [...d.results, { id: 'kaputt' }] as never }))
    const b = await device(browser, server, blankStore())
    await syncRun(b.page, '/profil')
    await expect(b.page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'unreadable')
    expect(ids(doc(server).results), 'dort unverändert').toEqual(['kaputt', 'r1'])
  })
})

test.describe('Zwei laufende Pläne', () => {
  test('keiner wird abgeschlossen; der Nutzer wählt, der andere pausiert mit allen Einheiten', async ({ browser }) => {
    const raw = filledStore()
    raw.athletes[0].trainingBlocks = [{ id: 'p', family: null, phase: 'GPP', startDay: day0, weeks: 4, status: 'active', createdAt: AT, updatedAt: AT,
      sessions: [{ id: 's1', day: 1, title: 'Kraft', kind: 'own', primaryIntent: 'strength', plannedDurationMin: 60 }], completions: [{ sessionId: 's1', day: day0, durationMin: 60, rpe: 7, at: AT }] }] as unknown as StoredAthlete['trainingBlocks']
    const parsed = parseStoredData(JSON.parse(JSON.stringify(raw)))
    expect(parsed.report.rejected).toEqual([])
    const sample = parsed.data!.athletes[0].trainingBlocks[0]
    expect(sample.completions).toHaveLength(1)
    const plan = (id: string, name: string) => ({ ...sample, id, name, status: 'active' as const, assignmentId: null })
    const { server, a, b } = await pair(browser)
    await changeHere(a, () => ({ trainingBlocks: [plan('pA', 'Plan A')] }))
    await changeHere(b, () => ({ trainingBlocks: [plan('pB', 'Plan B')] }))
    await syncRun(a)
    await syncRun(b)
    const status = async (p: Page) => Object.fromEntries((await athlete(p)).trainingBlocks.map((x) => [x.id, x.status]))
    expect(await status(b)).toEqual({ pA: 'active', pB: 'active' })
    await expect(b.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'plans')
    await b.getByRole('link', { name: 'Zu den Plänen' }).click()
    await expect(b.getByTestId('plan-choice')).toBeVisible()
    await b.getByTestId('plan-continue-pA').click()
    await expect.poll(() => status(b)).toEqual({ pA: 'active', pB: 'paused' })
    await syncRun(b, '/plan')
    await syncRun(a)
    expect(await status(a)).toEqual({ pA: 'active', pB: 'paused' })
    expect(doc(server).trainingBlocks.find((x) => x.id === 'pB')!.completions).toEqual(sample.completions)
  })
})

test.describe('Eine Sicherung zurückspielen', () => {
  test('G10 während B weiterarbeitet: nichts verschwindet', async ({ browser }) => {
    const { server, a, b } = await pair(browser)
    await changeHere(b, (d) => ({ results: [...d.results, { ...d.results[0], id: 'r2', score: 3050 }], workouts: [...d.workouts, { ...workout('w3', 'Neu'), updatedAt: T(0) }] }))
    await syncRun(b)
    await syncRun(a, '/profil')
    await openRestore(a, filledStore())
    await expect(a.getByTestId('restore-apply')).toBeDisabled()
    await a.keyboard.press('Escape')
    await syncRun(a)
    await syncRun(b)
    for (const p of [a, b]) {
      expect(ids((await athlete(p)).results)).toEqual(['r1', 'r2'])
      expect(ids((await athlete(p)).workouts)).toEqual(['w1', 'w2', 'w3'])
    }
    expect(ids(doc(server).results)).toEqual(['r1', 'r2'])
  })

  test('G14 bewusst Gelöschtes kommt nicht still zurück — mit Auswahl schon, auch auf B', async ({ browser }) => {
    const { server, a, b } = await pair(browser)
    await a.goto('/training')
    await deleteFirst(a)
    await syncRun(a, '/profil')
    await syncRun(b)
    expect(ids((await athlete(b)).workouts)).toEqual(['w2'])
    await openRestore(a, filledStore())
    await expect(a.getByTestId('restore-deleted')).toHaveAttribute('data-count', '1')
    await expect(a.getByTestId('restore-all-deleted')).not.toBeChecked()
    await expect(a.getByTestId('restore-apply')).toBeDisabled()
    await syncRun(a, '/profil')
    await syncRun(b)
    expect(ids((await athlete(b)).workouts)).toEqual(['w2'])
    expect(server.live('workout').map((r) => r.entry_id)).toEqual(['w2'])

    await openRestore(a, filledStore())
    await a.getByTestId('restore-all-deleted').check()
    await a.getByTestId('restore-apply').click()
    await expect.poll(async () => ids((await athlete(a)).workouts)).toEqual(['w1', 'w2'])
    await syncRun(a)
    await syncRun(b)
    expect(ids((await athlete(b)).workouts), 'ausdrücklich zurückgeholt').toEqual(['w1', 'w2'])
  })

  test('G11 zurückgeholt und sofort wieder gelöscht: gelöscht bleibt gelöscht', async ({ browser }) => {
    const { server, a, b } = await pair(browser)
    await a.goto('/training')
    await deleteFirst(a)
    await syncRun(a, '/profil')
    await openRestore(a, filledStore())
    await a.getByTestId('restore-all-deleted').check()
    await a.getByTestId('restore-apply').click()
    await expect.poll(async () => ids((await athlete(a)).workouts)).toEqual(['w1', 'w2'])
    await a.goto('/training')
    await deleteFirst(a)
    await syncRun(a, '/training')
    await syncRun(b)
    expect(ids((await athlete(b)).workouts)).toEqual(['w2'])
    expect(server.live('workout').map((r) => r.entry_id)).toEqual(['w2'])
  })

  test('rückgängig: der Stand davor kommt aus der automatischen Sicherung zurück', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page, '/profil')
    const backup = filledStore()
    Object.assign(backup.athletes[0], { results: [...backup.athletes[0].results, { ...backup.athletes[0].results[0], id: 'r9', score: 2900 }] })
    await openRestore(a.page, backup)
    await a.page.getByTestId('restore-apply').click()
    await expect.poll(async () => ids((await athlete(a.page)).results)).toEqual(['r1', 'r9'])
    await syncRun(a.page, '/profil')
    expect(ids(doc(server).results)).toEqual(['r1', 'r9'])
    await a.page.getByTestId('restore-undo').click()
    await expect.poll(async () => ids((await athlete(a.page)).results)).toEqual(['r1'])
    await syncRun(a.page, '/profil')
    expect(ids(doc(server).results)).toEqual(['r1'])
  })

  test('eine Datei aus einem anderen Konto braucht eine ausdrückliche Zustimmung', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page, '/profil')
    const foreign: StoredData = filledStore()
    foreign.athletes[0] = { ...foreign.athletes[0], name: 'Fremd', createdAt: '2026-01-01T00:00:00.000Z' }
    await openRestore(a.page, foreign, { owner: 'anderes-konto' })
    await expect(a.page.getByTestId('restore-apply')).toBeDisabled()
    await a.page.getByTestId('restore-foreign').getByRole('checkbox').check()
    await a.page.getByTestId('restore-apply').click()
    await expect.poll(async () => (await allAthletes(a.page)).length).toBe(2)
    expect((await athlete(a.page)).name, 'die eigene Person bleibt sie selbst').toBe('')
  })
})

test.describe('Warteschlange und Wiederholung', () => {
  test('ohne Netz zählt das Profil, was wartet; danach steht «abgeglichen» da', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page, '/profil')
    const status = a.page.getByTestId('sync-status')
    await expect(status).toHaveAttribute('data-state', 'synced')
    await changeHere(a.page, (d) => ({ results: [...d.results, { ...d.results[0], id: 'r2', score: 3050 }], workouts: [...d.workouts, workout('w3', 'Neu')] }))
    await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(status).toBeVisible()
    await a.context.setOffline(true)
    await expect(status).toHaveAttribute('data-state', 'offline')
    await expect(status).toHaveAttribute('data-pending', '2')
    await a.context.setOffline(false)
    await expect(status).toHaveAttribute('data-state', 'synced', { timeout: 40_000 })
    expect(ids(doc(server).results)).toEqual(['r1', 'r2'])
  })

  test('das Netz fällt aus, während das Profil sich aufbaut: es sagt es trotzdem', async ({ browser }) => {
    const { page } = await device(browser, new FakeServer(), filledStore())
    await syncRun(page, '/profil')
    // Der Ausfall kommt nach dem ersten Zeichnen und vor dem Lauscher: das Ereignis hört niemand.
    await page.addInitScript(() => {
      let weg = false
      Object.defineProperty(navigator, 'onLine', { get: () => !weg })
      const add = window.addEventListener.bind(window) as (type: string, ...rest: unknown[]) => void
      window.addEventListener = ((type: string, ...rest: unknown[]) => {
        if (type === 'offline') weg = true
        add(type, ...rest)
      }) as typeof window.addEventListener
    })
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('sync-status')).toHaveAttribute('data-state', 'offline')
  })

  test('mehrfach abgleichen schreibt nichts noch einmal', async ({ browser }) => {
    const { server, a, b } = await pair(browser)
    const before = server.writes.length
    for (const p of [a, b, a, b]) await syncRun(p)
    expect(server.writes.slice(before)).toEqual([])
  })

  test('bricht das Netz nach jedem Schreibvorgang ab, steht am Ende alles genau einmal da', async ({ browser }) => {
    const server = new FakeServer()
    for (const part of ['athlete_documents', 'push_series']) server.faults.push({ match: (m, url) => m === 'POST' && url.includes(part), status: 'lost' })
    const a = await device(browser, server, filledStore())
    await a.page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => (await syncState(a.page)).lastSyncedAt, { timeout: 80_000 }).not.toBeNull()
    expect(server.documents).toHaveLength(1)
    expect(server.live('workout')).toHaveLength(2)
    expect((await syncState(a.page)).conflicts).toEqual([])
    expect(ids((await athlete(a.page)).workouts)).toEqual(['w1', 'w2'])
  })
})

test.describe('Übergang vom bisherigen Abgleich', () => {
  test('ein Gerät mit altem Abgleichsstand: Unverändertes ohne Frage, eine alte Löschung gilt', async ({ browser }) => {
    const server = new FakeServer()
    const a = await device(browser, server, filledStore())
    await syncRun(a.page)
    // Seither hat ein anderes Gerät etwas ergänzt.
    const head = server.documents[0]
    const seenAt = String(head.updated_at)
    const seriesAt = server.now()
    changeElsewhere(server, (d) => ({ results: [...d.results, { ...d.results[0], id: 'r2', score: 3050 }] }))
    const store = filledStore()
    store.athletes[0].workouts = store.athletes[0].workouts.filter((w) => w.id !== 'w1')
    const b = await device(browser, server, store, {
      'kydon.sync.v1': JSON.stringify({ seen: { 'athlete-1': seenAt }, base: {}, lastSyncedAt: null, seriesSyncedAt: seriesAt, seriesPushedAt: seriesAt, conflicts: [], pool: null, deleted: {}, deletedEntries: [{ athlete_id: 'athlete-1', kind: 'workout', entry_id: 'w1', at: seriesAt }] }),
    })
    await syncRun(b.page)
    expect(ids((await athlete(b.page)).results)).toEqual(['r1', 'r2'])
    expect((await syncState(b.page)).conflicts).toEqual([])
    expect(server.live('workout').map((r) => r.entry_id)).toEqual(['w2'])
    await syncRun(a.page)
    expect(ids((await athlete(a.page)).workouts)).toEqual(['w2'])
  })
})

test.describe('Der Bestand wechselt (Team verlassen)', () => {
  test('Ungesendetes bleibt als eigene Sicherung, sonst nichts; ins eigene Konto geht nichts davon', async ({ browser }) => {
    const server = new FakeServer()
    server.poolOwner = '00000000-0000-4000-8000-000000000002'
    // Beim Beitritt mitgenommen: der Bestand liegt im Team.
    const a = await device(browser, server, filledStore(), { 'kydon.team.carry': 'carry' })
    await syncRun(a.page)
    await changeHere(a.page, (d) => ({ results: [...d.results, { ...d.results[0], id: 'r2', score: 3444, values: { distance_m: 3444 } }], workouts: [...d.workouts, workout('w3', 'Ungesendet')] as StoredWorkout[] }))
    server.poolOwner = '00000000-0000-4000-8000-000000000001'
    const before = server.writes.length
    await a.page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect.poll(async () => (await athlete(a.page)).results.length, { timeout: 20_000 }).toBe(0)
    await a.page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      d.athletes[0].profile.onboardingCompletedAt = '2026-01-01T00:00:00.000Z'
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    })
    await a.page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(a.page.getByTestId('sync-attention')).toHaveAttribute('data-kind', 'unsent')
    await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const row = a.page.getByTestId('sync-unsent')
    await expect(row).toHaveAttribute('data-count', '2')
    const [download] = await Promise.all([a.page.waitForEvent('download'), a.page.getByTestId('sync-unsent-save').click()])
    const text = readFileSync((await download.path())!, 'utf8')
    const file = JSON.parse(text)
    expect(ids(file.data.athletes[0].results)).toEqual(['r2'])
    expect(ids(file.data.athletes[0].workouts)).toEqual(['w3'])
    expect(text, 'was schon im Teambestand liegt, bleibt draussen').not.toContain('Erste Einheit')
    expect(server.writes.slice(before).filter((w) => w.includes('w3')), 'nichts hochgeladen').toEqual([])

    // Der Inhaber spielt die Datei ein: nur das Fehlende kommt dazu.
    // Sein Server nennt ihn auch als Eigner. Sonst nimmt ihm der erste Abgleich den Bestand,
    // und es entscheidet die Ladezeit, ob die Vorschau vorher noch zu bedienen ist.
    const ownServer = new FakeServer()
    ownServer.poolOwner = '00000000-0000-4000-8000-000000000002'
    const owner = await device(browser, ownServer, filledStore(), {}, '00000000-0000-4000-8000-000000000002')
    await owner.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await owner.page.locator('input[type=file][aria-label]').first().setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) })
    await expect(owner.page.getByTestId('restore-new')).toHaveAttribute('data-count', '2')
    if (await owner.page.getByTestId('restore-foreign').isVisible()) await owner.page.getByTestId('restore-foreign').getByRole('checkbox').check()
    await owner.page.getByTestId('restore-apply').click()
    await expect.poll(async () => ids((await athlete(owner.page)).results)).toEqual(['r1', 'r2'])
    expect(ids((await athlete(owner.page)).workouts)).toEqual(['w1', 'w2', 'w3'])

    // Verwerfen erst nach Rückfrage.
    await a.page.getByTestId('sync-unsent-ask').click()
    await a.page.getByTestId('sync-unsent-drop').click()
    await expect(row).toHaveCount(0)
  })
})
