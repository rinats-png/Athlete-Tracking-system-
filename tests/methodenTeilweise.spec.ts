import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { catalogKeyOf } from '../src/domain/catalogKey'
import { openGuest, querBlickDannHochkant } from './helpers'

/**
 * Methoden, die nur TEILWEISE vorhanden sind (docs/training/METHODENSTAND.md).
 * Jeder Fall belegt, was heute geht: die Übungen zusammenstellen, ausführen
 * und festhalten. Was der Methode noch fehlt, steht in `missing`; ein grüner
 * Fall macht sie NICHT vollständig. Reihenfolge: nach erwartetem Nutzen.
 *
 * Nicht hier: Nr. 2 (Hinweis auf mehr Last) prüfen r11-langzeit und
 * exerciseCatalog, Nr. 8 (Stangentempo) braucht eine Kamera und liegt bei barPath.
 */
const registry = JSON.parse(readFileSync(new URL('../src/data/library/exerciseRegistry.json', import.meta.url), 'utf8')) as { id: string; name: string }[]
const athlete = (page: Page) => page.evaluate(() => {
  const raw = Object.values(localStorage).map((v) => { try { return JSON.parse(v) } catch { return null } }).find((v) => Array.isArray(v?.athletes))
  return raw?.athletes.find((a: { id: string }) => a.id === raw.activeAthleteId)
})

type Logged = { exerciseKey: string; customName: string; sets: { reps: number | null; durationS?: number; distanceM?: number }[] }

const EX = {
  hip: ['90/90', 'EX_MOB_099_90_90_HIP_SWITCH'],
  swings: ['beinschwingen', 'EX_MOB_106_AKTIVE_BEINSCHWINGEN'],
  stretch: ['greatest', 'EX_MOB_097_WORLD_S_GREATEST_STRETCH'],
  ankle: ['knee-to-wall', 'EX_MOB_100_SPRUNGGELENK_DORSALFLEXIONS_'],
  book: ['open book', 'EX_MOB_101_OPEN_BOOK'],
  copenhagen: ['copenhagen', 'EX_CORE_112_COPENHAGEN_ADDUKTION'],
  nordic: ['nordic', 'EX_BW_042_NORDIC_HAMSTRING_CURL'],
  deadBug: ['dead bug', 'EX_CORE_110_DEAD_BUG'],
  birdDog: ['bird dog', 'EX_CORE_111_BIRD_DOG'],
  landing: ['drop landing', 'EX_PLYO_065_DROP_LANDING_LANDUNGSTRAININ'],
  brake: ['abbrems', 'EX_SPD_094_ABBREMS_DRILL'],
  shuttle: ['5-10-5', 'EX_SPD_090_5_10_5_SHUTTLE_RUN'],
  reactive: ['reaktive agil', 'EX_SPD_091_REAKTIVE_AGILITAT'],
  sled: ['sled sprint', 'EX_PLYO_066_SPRINT_START_BESCHLEUNIGUNG_'],
  hops: ['hürden', 'EX_PLYO_057_HURDEN_HOPS'],
  cmj: ['countermovement', 'EX_PLYO_054_COUNTERMOVEMENT_JUMP'],
  goblet: ['goblet', 'EX_STR_ACC_021_GOBLET_SQUAT'],
  stepUp: ['step-up', 'EX_STR_BAR_017_STEP_UP'],
  ring: ['stütz an ringen', 'EX_BW_129_RINGSTUTZ_HALTEN'],
  lead: ['schwungbein', 'EX_MOB_130_HURDEN_SCHWUNGBEIN'],
  trail: ['nachziehbein', 'EX_MOB_131_HURDEN_NACHZIEHBEIN'],
  arabesque: ['arabesque', 'EX_MOB_132_AKTIVE_ARABESQUE'],
  pushUp: ['liegestütz', 'EX_BW_034_LIEGESTUTZ'],
  squat: ['kniebeuge', 'EX_STR_BAR_001_KNIEBEUGE'],
} as const

const CASES: { method: string; missing: string; does: (keyof typeof EX)[] }[] = [
  { method: 'Nr. 44 Fussball, strukturiertes Aufwärmen', missing: 'zusammengestelltes Programm (Rechte offen)', does: ['nordic', 'landing'] },
  { method: 'Nr. 80 Fussball, Adduktoren', missing: 'Stufe festhalten', does: ['copenhagen'] },
  { method: 'Nr. 81 Laufen, Hüfte und Rumpf im Einstieg', missing: 'Programm', does: ['birdDog', 'deadBug'] },
  { method: 'Nr. 15 ältere Einsteiger', missing: 'eigener Einstieg', does: ['stepUp', 'goblet'] },
  { method: 'Nr. 14 Nachwuchs, Technik vor Last', missing: 'Technikstufe', does: ['goblet', 'pushUp'] },
  { method: 'Nr. 13 geplanter und reaktiver Richtungswechsel', missing: 'nichts, Seitenvergleich siehe seitenvergleich', does: ['shuttle', 'reactive'] },
  { method: 'Nr. 77 Basketball, Landen und Richtungswechsel', missing: 'Programm', does: ['landing', 'brake'] },
  { method: 'Nr. 38 Kraft im nutzbaren Bewegungsumfang', missing: 'Bewegungsumfang festhalten', does: ['squat'] },
  { method: 'Nr. 12 Schlittensprints', missing: 'Last aus dem Tempoverlust, Entscheid offen', does: ['sled'] },
  { method: 'Nr. 39 Knie zur Wand', missing: 'Messung in Zentimetern', does: ['ankle'] },
  { method: 'Nr. 64 Taekwondo, aktive Hüftbeweglichkeit', missing: 'Programm', does: ['swings', 'hip'] },
  { method: 'Nr. 78 Ski alpin, Beinachse und Rumpf', missing: 'Programm', does: ['nordic', 'deadBug'] },
  { method: 'Nr. 72 Golf, Rotation der vorderen Hüfte', missing: 'Messung der Rotation', does: ['hip', 'book'] },
  { method: 'Nr. 71 Klettern, Stütz', missing: 'nichts, ohne Wirkungsbeleg', does: ['pushUp', 'ring'] },
  { method: 'Nr. 82 Hürdensprint', missing: 'nichts, ohne Wirkungsbeleg', does: ['lead', 'trail'] },
  { method: 'Nr. 79 Gerätturnen', missing: 'Bewegungsweite festhalten', does: ['stretch', 'cmj'] },
  { method: 'Nr. 83 Tanz, aktive Arabesque', missing: 'nichts, ohne Wirkungsbeleg', does: ['arabesque'] },
]

for (const { method, missing, does } of CASES) {
  test(`${method}: Übungen ausgeführt und festgehalten (fehlt: ${missing})`, async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/frei/neu')
    for (const key of does) {
      await page.getByTestId('free-search').fill(EX[key][0])
      await page.getByTestId(`free-add-${EX[key][1]}`).click()
    }
    await page.getByTestId('free-build-start').click()
    await page.getByTestId('setlog-stage-close').click()
    for (const i of does.keys()) {
      // Ein Satz zählt mit Wiederholungen, Zeit oder Strecke, nie mit der Last allein.
      await page.locator(['reps', 'durationS', 'distanceM'].map((f) => `input[data-testid="setlog-${i}-0-${f}"]`).join(', ')).first().fill('6')
      await page.getByTestId(`setlog-tick-${i}-0`).click()
    }
    await page.getByTestId('free-minutes').fill('10')
    await page.getByTestId('free-rpe-6').click()
    await page.getByTestId('free-save').click()
    await expect(page).toHaveURL(/fertig/)
    const a = await athlete(page)
    // Im Trainingslog steht die Übung unter ihrer alten Kennung oder als eigene Übung mit Namen.
    const logged = a.workouts.flatMap((w: { exercises: Logged[] }) => w.exercises) as Logged[]
    const byId = new Map(registry.map((x) => [x.id, x.name]))
    expect(logged.map((x) => (x.exerciseKey === 'custom' ? x.customName : x.exerciseKey))).toEqual(does.map((key) => catalogKeyOf(EX[key][1]) ?? byId.get(EX[key][1])!.slice(0, 80)))
    for (const x of logged) expect(x.sets.map((set) => set.reps ?? set.durationS ?? set.distanceM)).toEqual([6])
    expect(a.diary.flatMap((e: { sessions: unknown[] }) => e.sessions)).toHaveLength(1)
  })
}

test('Nr. 30 kleine Spielformen: Blöcke mit der Uhr, Spielerzahl als Notiz (fehlt: eigene Felder)', async ({ page }) => {
  await openGuest(page)
  await page.goto('/plan/uhr')
  await page.getByTestId('clock-preset-intervals').click()
  await page.getByTestId('clock-start').click()
  await expect(page.getByTestId('clock-run')).toBeVisible()
  await querBlickDannHochkant(page, ['clock-pause'])
  await page.getByTestId('clock-pause').click()
  await page.getByTestId('clock-finish').click()
  await page.getByTestId('finish-rounds').fill('4')
  await page.getByTestId('finish-note').fill('4 gegen 4, 30 × 20 m')
  await page.getByTestId('finish-rpe-7').click()
  await page.getByTestId('finish-save').click()
  await expect(page).toHaveURL(/fertig/)
  const sessions = (await athlete(page)).diary.flatMap((e: { sessions: { note: string }[] }) => e.sessions)
  expect(sessions).toHaveLength(1)
  expect(sessions[0].note).toContain('4 gegen 4, 30 × 20 m')
})
