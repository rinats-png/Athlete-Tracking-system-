import { expect, test } from '@playwright/test'
import { openGuest } from './helpers'
import { answer, type QuestionKey } from '../src/domain/askKydon'
import type { StoredResult } from '../src/lib/store/localStore'

// Gegenprüfung zu /fragen: keine Aussage, die neben den Messungen nicht stimmt. Fiktive Daten.

const off = { remindersEnabled: false, reminderIntervalDays: {} }
const lauf = (id: string, day: string, values: Record<string, number>, testSlug = 'sled_push', equipment = ''): StoredResult =>
  ({
    id, testSlug, performedAt: `${day}T11:00:00.000Z`, createdAt: `${day}T11:00:00.000Z`, values, metrics: {}, score: values.durationSeconds ?? 26.5,
    ageYears: 30, sex: 'male', bodyWeightKg: 80, attempts: [], assessmentId: null,
    context: { surface: '', temperatureC: null, timeOfDay: null, equipment, trainingStatus: '' },
    protocol: { version: null, method: null, tester: '', deviation: '', abortReason: '', invalidAttempts: [] },
  }) as unknown as StoredResult
const mit = (id: string, day: string, loadKg = 100, s = 20) => lauf(id, day, { durationSeconds: s, loadKg })
const ohne = (id: string, day: string, s = 20) => lauf(id, day, { durationSeconds: s })
const fragen = (question: QuestionKey, results: StoredResult[]) =>
  answer(question, { athlete: { profile: {} as never, results, workouts: [] }, reminders: off, testSlug: 'sled_push' }).facts

test('zweimal ohne Last, dann mit: der Grund ist die fehlende Angabe, nicht andere Bedingungen', () => {
  const reihe = [ohne('a', '2026-01-01'), ohne('b', '2026-02-01'), mit('c', '2026-03-01')]
  for (const q of ['development', 'whyUnchanged'] as const) {
    const facts = fragen(q, reihe)
    expect(facts.find((f) => f.key === 'incomparable')?.params, q).toEqual({ n: 2 })
    expect(facts.map((f) => f.key), q).not.toContain('otherProtocol')
    expect(facts.map((f) => f.key), q).not.toContain('first')
  }
})

test('neuere Messung ohne Last: nicht «einzige» und nicht «letzte», sondern «vergleichbare»', () => {
  const eine = fragen('development', [mit('a', '2026-01-01'), ohne('b', '2026-02-01')])
  expect(eine.map((f) => f.key)).toContain('singleComparable')
  expect(eine.map((f) => f.key)).not.toContain('single')
  expect(fragen('whyUnchanged', [mit('a', '2026-01-01'), ohne('b', '2026-02-01')]).map((f) => f.key)).not.toContain('first')
  const zwei = fragen('development', [mit('a', '2026-01-01', 100, 20), mit('b', '2026-02-01', 100, 19), ohne('c', '2026-03-01')])
  expect(zwei.map((f) => f.key)).toContain('firstLastComparable')
  expect(zwei.map((f) => f.key)).not.toContain('firstLast')
})

test('«vergleichbar?»: nein bei 100 kg, 50 kg und ohne Last und beim Sprungprofil', () => {
  const schlitten = fragen('methods', [mit('a', '2026-01-01', 100), mit('b', '2026-02-01', 50), ohne('c', '2026-03-01')])
  expect(schlitten.map((f) => f.key)).toEqual(['methodsDiffer', 'methodsIncomplete'])
  const sprung = { pushOffCm: 40, sjHeight0Cm: 40, load1Kg: 20, sjHeight1Cm: 30 }
  const profil = fragen('methods', ['01', '02'].map((m) => lauf(m, `2026-${m}-01`, sprung, 'fv_profile_jump')))
  expect(profil).toEqual([{ key: 'methodsIncomplete', params: { slug: 'fv_profile_jump', n: 2, reason: 'quality.fvUncertain' } }])
})

test('anderes Gerät: der Grund ist das Gerät, nicht die unbekannte Schwankung', () => {
  const griff = (n: number, geraet: string) => lauf(`g${n}`, `2026-0${n}-01`, { gripKg: 50 + n }, 'grip_strength', geraet)
  const reihe = [1, 2, 3, 4, 5].map((n) => griff(n, 'Gerät A')).concat(griff(6, 'Gerät B'))
  const facts = answer('whyUnchanged', { athlete: { profile: {} as never, results: reihe, workouts: [] }, reminders: off, testSlug: 'grip_strength' }).facts
  expect(facts.map((f) => f.key)).not.toContain('errorUnknown')
})

test('Bildschirm: Zahl und Datum in der Sprache, Auswahl passt auf 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await openGuest(page)
  await page.evaluate((list) => {
    const s = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    s.athletes[0].results = list
    localStorage.setItem('kydon.data.v1', JSON.stringify(s))
  }, [mit('a', '2026-02-01', 100, 26.5)])
  await page.goto('/fragen', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('ask-q-development').click()
  await expect(page.getByTestId('ask-answer')).toContainText('26,5')
  await expect(page.getByTestId('ask-answer')).toContainText(/1\.2\.2026|01\.02\.2026|1\. Feb/)
  await expect(page.getByTestId('ask-answer')).not.toContainText('2026-02-01')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('neuere Messung ohne Wert: auch «Warum unverändert» sagt nicht «erst eine»', () => {
  const ohneWert = { ...mit('b', '2026-02-01'), score: null } as unknown as StoredResult
  const facts = fragen('whyUnchanged', [mit('a', '2026-01-01'), ohneWert])
  expect(facts.map((f) => f.key)).toEqual(['singleComparable', 'noValue'])
})

test('Schreibweise von Gerät und Untergrund und eine fehlende Angabe sind keine andere Bedingung', () => {
  const an = (slug: string, werte: Record<string, number>) => (id: string, day: string, surface: string, equipment: string) => {
    const r = lauf(id, day, werte, slug, equipment)
    return { ...r, context: { ...r.context, surface } }
  }
  const sprint = an('sprint_10m', { durationSeconds: 1.8 })
  expect(fragen('methods', [sprint('a', '2026-01-01', 'Bahn', 'Lichtschranke'), sprint('b', '2026-02-01', 'bahn', 'lichtschranke '), sprint('c', '2026-03-01', '', '')]).map((f) => f.key)).toEqual(['allComparable'])
  const griff = an('grip_strength', { gripKg: 50 })
  expect(fragen('methods', [griff('a', '2026-01-01', '', 'Jamar'), griff('b', '2026-02-01', '', 'jamar ')]).map((f) => f.key)).toEqual(['allComparable'])
  // Streng gerätegebunden: hier trennt auch der Vergleich selbst eine fehlende Angabe.
  expect(fragen('methods', [griff('a', '2026-01-01', '', 'Jamar'), griff('c', '2026-03-01', '', '')]).map((f) => f.key)).toEqual(['methodsDiffer'])
})
