import { expect, test } from '@playwright/test'
import { fieldsOf, valueOf } from '../src/domain/syncRecords'
import { emptyAthlete, parseAthlete } from '../src/lib/store/schema'
import { athlete, changeHere, device, doc, FakeServer, filledStore, syncRun, withResult } from './syncServer'

/**
 * Unabhängige Abnahme AB-1: JEDES Feld, das ein Mensch leeren kann, kommt leer an
 * und lässt den Athleten lesbar. Nachgestellter Server, nicht die echte Datenbank.
 */
const PROFIL: Record<string, unknown> = {
  firstName: 'Beispiel', lastName: 'Person', sex: 'female', birthDate: '1995-04-02', heightCm: 170, restingHr: 55, maxHr: 190, sport: 'Judo', position: 'Flügel', weightClass: '-63',
  maturityStage: 'post_phv', sportCategoryId: 'combat', disciplineId: 'judo', additionalDisciplineIds: ['mma'], goalKey: 'fitness', onboardingCompletedAt: '2026-01-01T00:00:00.000Z',
  reminderIntervalDays: { cooper_12min: 30 }, testGoals: { cooper_12min: 3200 }, onboardingStep: 3, performanceLevel: 'trained', trainingAgeYears: 5, sessionsPerWeek: 4, dominantSide: 'left',
  goal: 'Text', constraints: 'Text', competition: { name: 'Lauf', on: '2027-05-01' }, weeklyTarget: { sessions: 4, loadAU: 900 },
}
const LEER = emptyAthlete().profile as unknown as Record<string, unknown>

test('die Liste deckt jedes Feld des Profils ab', () => {
  // Ohne Leerzustand: Sprache, Masssystem, Schalter.
  expect(Object.keys(LEER).filter((k) => !(k in PROFIL)).sort()).toEqual(['locale', 'remindersEnabled', 'unitSystem'])
})

for (const feld of Object.keys(PROFIL).filter((k) => k !== 'onboardingStep'))
  test(`Profil «${feld}» geleert: Leerwert wie im leeren Bestand, Athlet lesbar`, () => {
    const voll = { ...LEER, ...PROFIL }
    const hier = valueOf('profile', fieldsOf('profile', { ...voll, [feld]: LEER[feld] }), voll)
    expect.soft(hier[feld]).toEqual(LEER[feld])
    expect(parseAthlete({ ...emptyAthlete(), profile: hier })).not.toBeNull()
  })

const ATHLET: Record<string, unknown> = {
  name: 'Beispiel', notes: 'Text', diaryFields: ['stress'], consent: { grantedAt: '2026-01-01T00:00:00.000Z', grantedBy: 'Beispiel', forMinor: true, withdrawnAt: null },
  coachMaxAge: { defaultDays: 90, perTest: { cooper_12min: 60 } }, nutrition: { pal: 1.7, weightRateBand: { minPctWeek: -0.7, maxPctWeek: -0.3 } }, cockpit: { ...emptyAthlete().cockpit, sleepDropPct: 20 },
}
for (const feld of Object.keys(ATHLET))
  test(`Athlet «${feld}» zurückgesetzt: Leerwert wie im leeren Bestand, Athlet lesbar`, () => {
    const leer = emptyAthlete() as unknown as Record<string, unknown>
    const voll = { ...leer, ...ATHLET }
    const hier = valueOf('athlete', fieldsOf('athlete', { ...voll, [feld]: leer[feld] }), voll)
    expect.soft(hier[feld]).toEqual(leer[feld])
    expect(parseAthlete({ ...leer, ...hier })).not.toBeNull()
  })

const AT = '2026-10-01T08:00:00.000Z'
const TAG = { id: 'd', day: '2026-10-01', weightKg: 80, sleepHours: 7, sleepQuality: 3, energy: 3, stress: 3, soreness: 3, steps: 5000, adherence: 3, sessions: [], note: 'Text', createdAt: AT, updatedAt: AT }
const KOERPER = { id: 'k', measuredOn: '2026-10-01', bodyWeightKg: 80, bodyFatPercent: 15, restingHr: 55, createdAt: AT }
for (const [area, voll, liste] of [['diary', TAG, 'diary'], ['biometrics', KOERPER, 'biometrics']] as const)
  test(`${area}: jede Angabe einzeln geleert, Eintrag bleibt lesbar`, () => {
    for (const feld of Object.keys(voll).filter((k) => !['id', 'day', 'measuredOn', 'createdAt', 'updatedAt', 'sessions'].includes(k))) {
      const leer = feld === 'note' ? '' : null
      const hier = valueOf(area, fieldsOf(area, { ...voll, [feld]: leer }), voll)
      expect(hier, feld).toEqual({ ...voll, [feld]: leer })
      expect(parseAthlete({ ...emptyAthlete(), [liste]: [hier] }), feld).not.toBeNull()
    }
  })

/** Bedient wie ein Mensch: Angabe auf B leeren, danach muss A weiter abgleichen. */
const BEDIENT = {
  performanceLevel: { wert: 'trained', label: /Leistungsniveau|Leistungsstufe/, leer: null },
  dominantSide: { wert: 'left', label: /Dominante Seite|Starke Seite/, leer: null },
  birthDate: { wert: '1995-04-02', label: /Geburtsdatum/, leer: null },
  constraints: { wert: 'Knie', label: /Einschränkungen/, leer: '' },
} as const
for (const [feld, { wert, label, leer }] of Object.entries(BEDIENT))
  test(`Auf B im Profil geleert («${feld}»): A bleibt im Abgleich, neue Messungen beider Geräte kommen an`, async ({ browser }) => {
    test.setTimeout(120_000)
    const server = new FakeServer()
    const store = filledStore()
    Object.assign(store.athletes[0].profile, { [feld]: wert })
    const { page: a } = await device(browser, server, store)
    await syncRun(a)
    const { page: b } = await device(browser, server, store)
    await syncRun(b, '/profil')
    await b.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true }))
    const eingabe = b.getByLabel(label).first()
    if ((await eingabe.evaluate((e) => e.tagName)) === 'SELECT') await eingabe.selectOption('')
    else await eingabe.fill('')
    await eingabe.blur()
    await expect.poll(async () => ((await athlete(b)).profile as unknown as Record<string, unknown>)[feld]).toEqual(leer)
    await changeHere(b, (x) => withResult(x, 'r2'))
    await syncRun(b)
    await syncRun(a)
    expect.soft(((await athlete(a)).profile as unknown as Record<string, unknown>)[feld]).toEqual(leer)
    expect.soft((await athlete(a)).results.map((r) => r.id).sort()).toEqual(['r1', 'r2'])
    await changeHere(a, (x) => withResult(x, 'r3'))
    for (let i = 0; i < 2; i++) await syncRun(a, '/profil')
    expect(doc(server).results.map((r) => r.id).sort()).toEqual(['r1', 'r2', 'r3'])
  })
