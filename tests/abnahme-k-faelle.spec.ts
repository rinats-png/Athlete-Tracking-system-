import { expect, test, type Page } from '@playwright/test'
import de from '../src/i18n/de.json' with { type: 'json' }
import { getTest } from '../src/data/testCatalog'
import { ARCHIVED_REFERENCES } from '../src/data/referencesArchive'
import { WITHHELD_REFERENCES } from '../src/data/references'
import { assessPerformance } from '../src/domain/performanceAssessment'
import { ruleIdOf, type RatingContext } from '../src/domain/referenceSelection'
import { formerRatingOf, referenceStampStatus } from '../src/domain/referenceHistory'
import { selectReferences } from '../src/domain/referenceSelection'
import { summarizeSession } from '../src/domain/workoutSummary'
import { aggregateAttempts, attemptContextFor } from '../src/domain/assessment'
import { validateTestInput } from '../src/domain/inputValidation'
import { clockAt, clockCues, clockPhases, clockTotalS, type ClockSpec } from '../src/domain/workoutClock'
import { clockRoundsDone } from '../src/domain/clockResult'
import { resultFields, totalReps } from '../src/domain/workoutResult'
import { deriveMetrics } from '../src/lib/metrics/derive'
import type { StoredAthlete, StoredResult } from '../src/lib/store/localStore'
import { SENSITIVE_CONSENT_VERSION } from '../src/lib/sensitiveConsent'
import { openGuest, querBlickDannHochkant } from './helpers'
import { AT, FakeServer, TRAINER, USER, athlete, blankStore, changeHere, device, doc, filledStore, syncRun, withResult } from './syncServer'
import { netz } from './ohneNetz'

/**
 * Unabhängige Abnahme der K-Fälle (docs/masterauftraege/05, Paket H), eigene Worte und eigene
 * Zahlen. Nur was auf diesem Stand schon eine Funktion hat; der Rest steht im Bericht.
 */

const derive = (slug: string, values: Record<string, number>) => deriveMetrics(getTest(slug)!, values, { bodyWeightKg: 75 } as never) as Record<string, number | undefined>
const activeAthlete = (page: Page) =>
  page.evaluate(() => { const d = JSON.parse(localStorage.getItem('kydon.data.v1')!); return d.athletes.find((a: { id: string }) => a.id === d.activeAthleteId) ?? d.athletes[0] })
const open = async (page: Page, path: string) => { await openGuest(page); await page.goto(path, { waitUntil: 'domcontentloaded' }) }

test.describe('K-010 Schwimmzeit', () => {
  for (const [name, min, sek] of [['nur Sekunden', '', '67,43'], ['Minuten und Sekunden', '1', '7,43']] as const) {
    test(`${name}: gespeichert sind genau 6743 Hundertstel`, async ({ page }) => {
      await open(page, '/tests/swim_100m')
      if (min) await page.getByPlaceholder('min', { exact: true }).fill(min)
      await page.getByPlaceholder('sek', { exact: true }).fill(sek)
      await page.getByRole('button', { name: /speichern/i }).first().click()
      await expect.poll(async () => (await activeAthlete(page)).results.length).toBe(1)
      expect((await activeAthlete(page)).results[0].values.durationSeconds * 100).toBeCloseTo(6743, 6)
    })
  }

  test('Anzeige behält die gemessenen Hundertstel über einer Minute', async ({ page }) => {
    await open(page, '/tests/swim_100m')
    await page.getByPlaceholder('sek', { exact: true }).fill('67,43')
    await page.getByRole('button', { name: /speichern/i }).first().click()
    await expect(page).toHaveURL(/ergebnis/)
    await expect(page.getByRole('main')).toContainText(/1:07[.,]43/, { timeout: 4000 })
  })
})

test('K-015 fliegender Sprint: 20 m in 2,40 s sind im Mittel 8,33 m/s', () => {
  expect(derive('flying_sprint_20m', { durationSeconds: 2.4 }).avg_velocity_m_s).toBeCloseTo(8.333, 2)
})

test('K-015 der Mittelwert der Messstrecke wird nicht als Höchstgeschwindigkeit bezeichnet', () => {
  expect(getTest('flying_sprint_20m')!.summary.de).not.toMatch(/ist die maximale Sprintgeschwindigkeit/)
})

test('K-026 Reaktivkraft: Höhe durch Kontaktzeit, Fallhöhe geht nicht ein', () => {
  const a = derive('drop_jump_rsi', { contactTimeMs: 250, reboundHeightCm: 35, dropHeightCm: 30 })
  expect(a.rsi_m_s).toBeCloseTo(1.4, 6)
  expect(derive('drop_jump_rsi', { contactTimeMs: 250, reboundHeightCm: 35, dropHeightCm: 60 }).rsi_m_s).toBe(a.rsi_m_s)
  expect(getTest('drop_jump_rsi')!.primaryUnit).toBe('m/s')
})

test('K-027 Seriensprung: unmögliche Flugzeit je Sprung wird nicht gewertet', () => {
  // Zwölf Sprünge mit zusammen 48 s Flug wären vier Sekunden je Sprung.
  const values = { jumpCount: 12, totalFlightTimeS: 48 }
  const issues = validateTestInput(getTest('bosco_jump_60s')!, values, { bodyWeightKg: 75, performedOn: '2026-12-01', equipment: 'Matte' })
  const w = derive('bosco_jump_60s', values).bosco_power_w_per_kg
  expect(issues.some((i) => i.severity === 'error') || w == null, `gewertet mit ${w} W/kg`).toBe(true)
})

test.describe('K-034 bis K-039 Uhr und Ergebnis', () => {
  const spec: ClockSpec = { kind: 'intervals', workS: 60, restS: 60, rounds: 10, warnS: 5, prepS: 0 }

  test('zehn Minuten Arbeit, neun Minuten Pause, nach dem letzten Intervall keine', () => {
    const p = clockPhases(spec)
    const sum = (k: string) => p.filter((x) => x.kind === k).reduce((s, x) => s + x.durationS, 0)
    expect([sum('work'), sum('rest'), clockTotalS(spec), p.at(-1)!.kind]).toEqual([600, 540, 1140, 'work'])
  })

  test('Rückkehr nach langer Sperre: Phase aus der Zeit, ein Phasensignal, keine Wiederholungen', () => {
    const vorher = clockAt(spec, 70), nachher = clockAt(spec, 70 + 415) // mitten in Pause 1 → 485 s
    expect([nachher.phase!.kind, nachher.round, Math.round(nachher.remainingS)]).toEqual(['work', 5, 55])
    expect(clockCues(vorher, nachher).filter((c) => c.kind === 'phase')).toHaveLength(1)
    expect(resultFields({ rounds: 5, repsPerRound: null, extraReps: null, distanceM: null })).toEqual({ rounds: 5 })
  })

  test('Sperre in der Pause am Bildschirm: Phase und Runde stimmen, Wiederholungen bleiben leer', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-10T10:00:00Z') })
    await open(page, '/plan/uhr')
    await page.getByTestId('clock-preset-tabata').click()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await page.clock.runFor(35_000) // 10 Vorlauf + 20 Arbeit + 5 → Pause 1
    await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', 'rest')
    await page.clock.fastForward(65_000) // 100 s: Runde 4, Arbeit beginnt
    await page.clock.runFor(1000)
    await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', /work|warn/)
    await expect(page.getByTestId('clock-phase')).toContainText('4')
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await page.getByTestId('finish-rpe-7').click()
    await page.getByTestId('finish-save').click()
    const s = (await activeAthlete(page)).diary[0].sessions[0]
    expect(s.rounds).toBe(3)
    expect(s.reps ?? null).toBeNull()
  })

  test('Abbruch in Runde 5: vier fertige Runden bleiben', () => {
    const emom: ClockSpec = { kind: 'emom', workS: 60, restS: 0, rounds: 12, warnS: 5, prepS: 10 }
    expect(clockRoundsDone(emom, clockAt(emom, 10 + 4 * 60 + 25), 0)).toBe(4)
  })

  test('übersprungene Arbeit zählt nicht als gemessene Runde', async ({ page }) => {
    await open(page, '/plan/uhr')
    await page.getByTestId('clock-preset-tabata').click()
    await page.getByTestId('clock-start').click()
    await expect(page.getByTestId('clock-run')).toBeVisible()
    await querBlickDannHochkant(page, ['clock-pause'])
    await page.getByTestId('clock-skip').click() // Vorlauf
    await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', /work|warn/)
    await page.getByTestId('clock-skip').click() // Arbeit Runde 1, keine Sekunde gearbeitet
    await expect(page.getByTestId('clock-run')).toHaveAttribute('data-phase', 'rest')
    await page.getByTestId('clock-pause').click()
    await page.getByTestId('clock-finish').click()
    await page.getByTestId('finish-rpe-3').click()
    await page.getByTestId('finish-save').click()
    expect((await activeAthlete(page)).diary[0].sessions[0].rounds ?? 0).toBe(0)
  })

  test('AMRAP: vier Runden zu 18 und elf weitere sind 83; Runden stehen getrennt', () => {
    const r = { rounds: 4, repsPerRound: 18, extraReps: 11, distanceM: null }
    expect(totalReps(r)).toBe(83)
    expect(resultFields(r)).toMatchObject({ rounds: 4, reps: 83 })
  })
})

test.describe('K-041 Doppelrolle', () => {
  test('eigenes Profil erscheint in keiner Traineransicht und zählt nicht mit', async ({ page }) => {
    // Das eigene Profil trägt keinen Namen (isOwnProfile); mit Namen führt es die App bewusst als Athleten.
    test.setTimeout(120_000)
    await openGuest(page)
    await page.evaluate(() => {
      const acc = JSON.parse(localStorage.getItem('kydon.account.v1')!)
      localStorage.setItem('kydon.account.v1', JSON.stringify({ ...acc, role: 'coach', tests: true }))
      const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const own = d.athletes[0]
      Object.assign(own, { name: '', isSelf: true, profile: { ...own.profile, firstName: 'Selbstprofil' } })
      const ergebnis = (id: string) => ({ id, testSlug: 'cooper_12min', performedAt: '2026-12-10T11:00:00.000Z', values: { distance_m: 2800 }, metrics: {}, score: 2800, bodyWeightKg: 70, ageYears: 30, sex: 'male', assessmentId: null, createdAt: '2026-12-10T11:00:00.000Z' })
      d.athletes.push(...['Ada', 'Bo', 'Cem'].map((name, i) => ({ ...own, id: `betreut-${i}`, name, isSelf: false, results: [ergebnis(`b${i}`)] })))
      own.results = [ergebnis('selbst')]
      d.role = 'coach'; d.activeAthleteId = 'betreut-0'
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    })
    const gefunden: string[] = []
    for (const path of ['/', '/trainer', '/trainer/team', '/trainer/gruppentest', '/trainer/testtag', '/trainer/vergleich', '/trainer/wochenbericht', '/trainer/gruppenbericht', '/trainer/heatmap', '/trainer/nachweis']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await page.locator('main').waitFor()
      await page.waitForTimeout(1200)
      const text = await page.locator('main').innerText()
      if (/Selbstprofil/.test(text)) gefunden.push(`${path}: Name`)
      if (/(?<!mindestens |ab )\b4 (Athlet|Person|Teilnehm)/.test(text)) gefunden.push(`${path}: zählt vier`)
    }
    expect(gefunden).toEqual([])
  })
})

test.describe('K-043 Kontowechsel mit Ungesendetem', () => {
  test('das zweite Konto sieht die Messung nicht und überträgt sie nicht', async ({ browser }) => {
    test.fail(true, 'Mangel K-043-1: nach einfachem Abmelden bleibt der Bestand für das nächste Konto lesbar (übertragen wird er nicht)')
    test.setTimeout(120_000)
    const server = new FakeServer()
    server.pools = { [USER]: USER, [TRAINER]: TRAINER }
    const { page, context } = await device(browser, server, filledStore())
    await syncRun(page)
    await netz(context, false)
    await changeHere(page, (a) => withResult(a, 'r77'))
    await netz(context, true)
    // Kein Abgleich mehr vor dem Wechsel: abmelden über die Oberfläche.
    server.faults.push(...Array.from({ length: 40 }, () => ({ match: (m: string) => m !== 'GET', status: 503 as const })))
    await page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Abmelden', exact: true }).click()
    // Die App lädt sich nach dem Abmelden selbst neu.
    await page.waitForURL((u) => u.pathname === '/')
    await page.waitForLoadState('load')
    expect(await page.evaluate(() => localStorage.getItem('kydon.account.v1'))).toBeNull()
    server.faults.length = 0
    await context.unroute('**/*.supabase.co/**')
    await server.attach(context, TRAINER)
    await page.evaluate((id) => {
      localStorage.setItem('kydon.account.v1', JSON.stringify({ name: 'Zweite', email: 'zweite@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z', dpaAcceptedAt: null, dpaVersion: null }))
      localStorage.setItem('kydon.mode', 'own')
      const user = { id, email: 'zweite@baseline.test' }
      localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', refresh_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user }))
    }, TRAINER)
    await page.goto('/verlauf', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(6000)
    expect(JSON.stringify(server.documents.filter((d) => d.owner_id === TRAINER)), 'nichts im Namen des zweiten Kontos').not.toContain('r77')
    const sichtbar = await page.evaluate(() => localStorage.getItem('kydon.data.v1') ?? '')
    expect(sichtbar.includes('r77'), 'Bestand der ersten Person liegt offen im Gerät des zweiten Kontos').toBe(false)
  })
})

test.describe('K-046 Widerruf der Datenfreigabe', () => {
  const consent = (user: string, withdrawn: string | null = null) => ({ user_id: user, version: SENSITIVE_CONSENT_VERSION, kind: 'coach', withdrawn_at: withdrawn })
  const tag = { id: 'd1', day: '2026-12-10', weightKg: 75, sleepHours: 7.5, sleepQuality: 4, energy: 4, stress: 2, soreness: 3, steps: 9000, adherence: 4, sessions: [], note: '', createdAt: AT, updatedAt: AT }
  const bestand = () => { const s = filledStore(); s.athletes[0].diary = [{ ...tag }] as unknown as StoredAthlete['diary']; return s }
  const amServer = (server: FakeServer) => JSON.stringify([doc(server), ...server.live('diary').map((r) => r.payload)])
  const heikel = /"(sleepHours|sleepQuality|energy|stress|soreness)":\d/
  const aendern = (a: StoredAthlete) => ({ diary: a.diary.map((e) => ({ ...e, steps: 4321, updatedAt: new Date().toISOString() })) })

  test('ein zweites eigenes Gerät mit altem Stand bringt nichts zurück', async ({ browser }) => {
    test.setTimeout(120_000)
    const server = new FakeServer()
    server.consent = [consent(USER)]
    const a = (await device(browser, server, bestand())).page
    await syncRun(a)
    const b = (await device(browser, server, blankStore())).page
    await syncRun(b)
    expect((await athlete(b)).diary[0].sleepHours).toBe(7.5)
    server.consent = [consent(USER, new Date().toISOString())]
    await syncRun(a)
    expect(amServer(server)).not.toMatch(heikel)
    await changeHere(b, aendern)
    await syncRun(b)
    await syncRun(a)
    expect(amServer(server)).toContain('4321')
    expect(amServer(server)).not.toMatch(heikel)
  })

  test('im Team bringt die Kopie des Trainers nichts zurück', async ({ browser }) => {
    test.setTimeout(120_000)
    const server = new FakeServer()
    server.pools = { [TRAINER]: USER }
    server.consent = [consent(USER), consent(TRAINER)]
    const a = (await device(browser, server, bestand())).page
    await syncRun(a)
    const t = (await device(browser, server, blankStore(), {}, TRAINER)).page
    await syncRun(t)
    expect((await athlete(t)).diary[0].sleepHours).toBe(7.5)
    server.consent = [consent(USER, new Date().toISOString()), consent(TRAINER)]
    await syncRun(a)
    expect(amServer(server)).not.toMatch(heikel)
    await changeHere(t, aendern)
    await syncRun(t)
    expect(amServer(server)).toContain('4321')
    expect(amServer(server), 'nach dem Widerruf der Person').not.toMatch(heikel)
  })
})

test.describe('K-047 bis K-049 Bewertung', () => {
  const ohne: RatingContext = { sex: null, birthDate: null, disciplineIds: [] }
  const messung = (id: string, day: string, score: number, over: Partial<StoredResult> = {}) => ({
    id, testSlug: 'grip_strength', performedAt: `${day}T11:00:00.000Z`, values: { gripKg: score }, metrics: {}, score, bodyWeightKg: null, ageYears: null, sex: null,
    assessmentId: null, attempts: [], attemptSelection: null, photo: null, createdAt: `${day}T11:00:00.000Z`,
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment: '', trainingStatus: '' }, ...over,
  }) as unknown as StoredResult

  test('ohne Angaben zur Person: keine Gruppe, keine Stufe, aber eigener Verlauf', () => {
    const rs = [38, 39, 38.5, 39.5, 43].map((v, i) => messung(`g${i}`, `2026-0${i + 1}-10`, v))
    const a = assessPerformance(rs, rs[4], { context: ohne })
    for (const key of ['reference', 'sport', 'organisation'] as const) {
      const c = a.comparisons.find((x) => x.key === key)!
      expect([key, c.reference ?? null, c.level ?? null]).toEqual([key, null, null])
    }
    expect(a.observed!.difference).toBeCloseTo(3.5, 6)
    expect(a.best!.isBest).toBe(true)
    expect(a.series).toHaveLength(5)
  })

  test('ersetzte Quelle: alte Einordnung bleibt nachrechenbar, das Ergebnis unverändert', () => {
    expect(ARCHIVED_REFERENCES.length).toBeGreaterThan(0)
    let geprueft = 0
    for (const { entry, from } of ARCHIVED_REFERENCES) {
      const wert = entry.values?.[Math.floor(entry.values.length / 2)] ?? entry.mean
      if (wert == null) continue
      const r = messung('alt', '2026-06-10', wert, {
        testSlug: entry.testSlug, values: { [entry.metricKey]: wert }, metrics: { [entry.metricKey]: wert }, reference: { ruleId: ruleIdOf(entry), referenceVersion: from },
      } as Partial<StoredResult>)
      const vorher = JSON.stringify(r)
      // Trägt die Gruppe heute keinen Fremdvergleich mehr (Betreiberentscheid zur Gruppengrösse), wird auch der alte nicht wiederholt.
      const zuKlein = WITHHELD_REFERENCES.some((w) => w.reason === 'sample' && w.basisId === ruleIdOf(entry))
      if (zuKlein) expect(formerRatingOf(r), ruleIdOf(entry)).toBeNull()
      else expect(formerRatingOf(r), ruleIdOf(entry)).not.toBeNull()
      expect(referenceStampStatus(r, ohne), ruleIdOf(entry)).not.toBe('current')
      expect(JSON.stringify(r)).toBe(vorher)
      geprueft++
    }
    expect(geprueft).toBeGreaterThan(0)
  })
})

test.describe('Gegenbeispiele ohne passende Referenz', () => {
  // K-004, 006 bis 009, 013, 014, 018, 021, 022, 024, 030, 033: solange keine geprüfte Gruppe hinterlegt ist, darf nichts zugeordnet werden.
  const OHNE: [string, string, number][] = [
    ['swim_100m', 'durationSeconds', 71.3], ['snatch_1rm', 'one_rm_kg', 96], ['flying_sprint_20m', 'durationSeconds', 2.31],
    ['illinois_agility', 'durationSeconds', 15.9], ['eccentric_adductor_strength', 'peakForceN', 260], ['casualty_drag_20m', 'durationSeconds', 14],
    ['single_leg_hop', 'hopDistanceCm', 172], ['sprint_drag_carry', 'durationSeconds', 118], ['punch_test_60s', 'reps', 210],
    // K-030: die Tabelle der Quelle gilt für Würfe auf eine Puppe, die App misst am Partner.
    ['special_wrestling_fitness_test', 'totalThrows', 27],
  ]
  for (const [slug, key, wert] of OHNE) {
    test(`${slug}: weder Perzentil noch Stufe, für kein Alter und Geschlecht`, () => {
      expect(getTest(slug), 'Test gibt es').toBeTruthy()
      const treffer: string[] = []
      for (const sex of ['male', 'female'] as const) for (const ageYears of [10, 15, 18, 21, 26, 27, 44]) for (const performanceLevel of ['recreational', 'elite'] as const) for (const sport of ['judo', 'wrestling', 'freestyle_wrestling']) {
        const s = selectReferences(slug, { [key]: wert }, { sex, ageYears, disciplineIds: [sport], mainSport: { disciplineId: sport, performanceLevel, position: '', weightClass: '55' }, method: null, protocolVersion: null } as never)
        if (s.primary || s.all.length) treffer.push(`${sex} ${ageYears} ${performanceLevel}`)
      }
      expect(treffer).toEqual([])
    })
  }
})

test.describe('K-025 Mittelwert und Bestwert', () => {
  test('drei Sprünge: Mittel und Bestwert sind zwei Zahlen, ein Wert allein bleibt ein Wert', () => {
    const ctx = attemptContextFor('five_bound_test')!
    const drei = [11.2, 12.1, 12.7].map((distanceM) => ({ distanceM }))
    expect(aggregateAttempts(drei, 'mean', ctx)!.distanceM).toBeCloseTo(12, 9)
    expect(aggregateAttempts(drei, 'best', ctx)!.distanceM).toBe(12.7)
  })

  test('gespeichert bleiben alle Versuche und die gewählte Regel', async ({ page }) => {
    await open(page, '/tests/five_bound_test')
    const form = page.locator('#ergebnis-erfassen')
    for (const [i, w] of ['11,2', '12,1', '12,7'].entries()) {
      await form.getByRole('button', { name: de.attempts.add, exact: true }).click()
      await form.getByLabel(de.attempts.value.replace('{{index}}', String(i + 1)), { exact: true }).fill(w)
    }
    await form.getByRole('button', { name: 'Ergebnis speichern' }).click()
    await expect.poll(async () => (await activeAthlete(page)).results.length).toBe(1)
    const r = (await activeAthlete(page)).results[0]
    expect(r.attempts).toEqual([{ distanceM: 11.2 }, { distanceM: 12.1 }, { distanceM: 12.7 }])
    expect([r.attemptSelection, r.score]).toEqual(['best', 12.7])
  })

  test('Einbeinsprung: drei Versuche je Seite lassen sich festhalten', async ({ page }) => {
    await open(page, '/tests/single_leg_hop')
    await expect(page.getByRole('main')).toContainText(/Mittelwert|Bestwert|Versuch 1/, { timeout: 5000 })
  })

  test('Einbeinsprung: je Seite drei Versuche, Bestwert je Seite, alle gespeichert', async ({ page }) => {
    await open(page, '/tests/single_leg_hop')
    const reihe = [[150, 160], [158, 157], [155, 165]]
    for (const [i, [l, r]] of reihe.entries()) {
      await page.getByRole('button', { name: 'Versuch', exact: true }).click()
      await page.getByLabel(`Versuch ${i + 1}: Sprungweite links`).fill(String(l))
      await page.getByLabel(`Versuch ${i + 1}: Sprungweite rechts`).fill(String(r))
    }
    await page.getByRole('button', { name: /speichern/i }).first().click()
    await expect.poll(async () => (await activeAthlete(page)).results.length).toBe(1)
    const r = (await activeAthlete(page)).results[0]
    expect([r.values.hopLeftCm, r.values.hopRightCm, r.attemptSelection]).toEqual([158, 165, 'best'])
    expect(r.attempts).toEqual(reihe.map(([hopLeftCm, hopRightCm]) => ({ hopLeftCm, hopRightCm })))
  })
})

test('K-037 zehn Sätze mit fallenden Wiederholungen: gezählt und bewegt wird nur, was geschafft wurde', () => {
  const satz = (reps: number) => ({ exerciseId: null, name: 'Rudern', kind: 'work', weightKg: 55, reps, rir: null, seconds: null }) as never
  const wdh = [10, 10, 10, 10, 10, 9, 7, 6, 4, 2]
  const sum = summarizeSession(wdh.map(satz), [], () => undefined)
  expect([sum.sets, sum.volumeKg]).toEqual([10, 78 * 55])
})

test('K-031 Judogi: Halten in Sekunden, Klimmzüge in Wiederholungen, getrennte Reihen', () => {
  expect([getTest('judogi_chin_up_hold')!.primaryUnit, getTest('judogi_chin_up_reps')!.primaryUnit]).toEqual(['s', 'Wdh.'])
  const r = (testSlug: string, score: number, day: string) => ({ id: testSlug + day, testSlug, performedAt: `${day}T10:00:00.000Z`, values: {}, metrics: {}, score }) as unknown as StoredResult
  const all = [r('judogi_chin_up_hold', 41, '2026-04-01'), r('judogi_chin_up_reps', 12, '2026-05-01')]
  expect(assessPerformance(all, all[1])).toMatchObject({ count: 1, observed: null })
})

test('K-032 Sprint-Drag-Carry: Deutsch und Englisch beschreiben denselben Seitwärtslauf', () => {
  const { de: d, en } = getTest('sprint_drag_carry')!.instructions
  expect(en).toContain('lateral shuffle')
  expect(d).not.toMatch(/Überkreuz(?!en)/)
  for (const text of [d, en]) expect(text).toMatch(/25.*41.*18/s)
})

test('K-033 Ziehen mit anderer Last ist keine Entwicklung derselben Leistung', () => {
  const r = (id: string, score: number, loadKg: number, day: string) => ({ id, testSlug: 'casualty_drag_20m', performedAt: `${day}T10:00:00.000Z`, values: { durationSeconds: score, loadKg }, metrics: { durationSeconds: score }, score }) as unknown as StoredResult
  const all = [r('a', 21, 105, '2026-04-01'), r('b', 13, 70, '2026-05-01')]
  expect(assessPerformance(all, all[1]).observed).toBeNull()
})

test('K-010 Kurvenachse: gerechnete Zeitmarken zeigen keine Hundertstel', async ({ page }) => {
  await open(page, '/tests/marathon_finish_time')
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.athletes[0].results = [14106, 13670, 13241].map((score, i) => ({
      id: `m${i}`, testSlug: 'marathon_finish_time', score, values: { durationSeconds: score }, metrics: { durationSeconds: score },
      performedAt: `2026-0${i + 1}-10T12:00:00.000Z`, createdAt: `2026-0${i + 1}-10T12:00:00.000Z`,
    }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/verlauf/test/marathon_finish_time', { waitUntil: 'domcontentloaded' })
  const marks = page.locator('svg text').filter({ hasText: /\d:\d\d/ })
  await expect(marks.first()).toBeVisible()
  expect((await marks.allTextContents()).filter((x) => /:\d\d[.,]\d/.test(x))).toEqual([])
})

test('übervoller Testtag: die Meldung sagt «gekürzt», nicht «fehlt»', async ({ page }) => {
  await open(page, '/')
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const ids = Array.from({ length: 251 }, (_, i) => `a${i}`)
    data.testDays = [{ id: 'tag-1', plannedOn: '2026-10-01', name: 'Halle', testSlugs: ['countermovement_jump'], athleteIds: ids, absentIds: [], createdAt: '2026-10-01T08:00:00.000Z' }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.reload({ waitUntil: 'domcontentloaded' })
  const notice = page.getByTestId('data-load-notice')
  await expect(notice).toContainText('wurden auf 250 gekürzt: 1')
  await expect(notice).not.toContainText('participants_trimmed')
  await expect(notice).not.toContainText('fehlt in der Auswertung')
})

test('K-010 Kurvenachse: enge Schwimmzeiten behalten drei verschiedene Marken im Bild', async ({ page }) => {
  await open(page, '/tests/swim_50m')
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    data.athletes[0].results = [60.5, 59.9, 59.2].map((score, i) => ({
      id: `s${i}`, testSlug: 'swim_50m', score, values: { durationSeconds: score }, metrics: { durationSeconds: score },
      performedAt: `2026-0${i + 1}-10T12:00:00.000Z`, createdAt: `2026-0${i + 1}-10T12:00:00.000Z`,
    }))
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })
  await page.goto('/verlauf/test/swim_50m', { waitUntil: 'domcontentloaded' })
  const marks = page.locator('svg text').filter({ hasText: /^\d+[:,.]\d\d/ })
  await expect(marks.first()).toBeVisible()
  const texts = await marks.allTextContents()
  expect(new Set(texts).size).toBe(texts.length)
  expect(await marks.evaluateAll((els) => els.every((e) => Number(e.getAttribute('y')) >= 0))).toBe(true)
})
