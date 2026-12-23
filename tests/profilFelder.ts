import { emptyAthlete } from '../src/lib/store/schema'

/**
 * Je Angabe des Profils zwei gültige Werte und der Leerwert — damit Prüffälle
 * JEDES Feld setzen, ändern und leeren können. Kommt eines dazu, wird
 * `sync-zufall.spec.ts` rot, bis es hier steht.
 */
export const PROFIL_WERTE: Record<string, [unknown, unknown]> = {
  firstName: ['Beispiel', 'Muster'],
  lastName: ['Person', 'Mensch'],
  sex: ['female', 'male'],
  birthDate: ['1995-04-02', '2001-11-30'],
  heightCm: [170, 182],
  restingHr: [55, 61],
  maxHr: [190, 184],
  sport: ['Judo', 'Rudern'],
  position: ['Flügel', 'Mitte'],
  weightClass: ['-63', '-70'],
  maturityStage: ['post_phv', 'pre_phv'],
  sportCategoryId: ['combat', 'endurance'],
  disciplineId: ['judo', 'bjj'],
  additionalDisciplineIds: [['mma'], ['bjj', 'mma']],
  goalKey: ['fitness', 'competition'],
  onboardingCompletedAt: ['2026-01-01T00:00:00.000Z', '2026-02-01T00:00:00.000Z'],
  onboardingStep: [3, 5],
  reminderIntervalDays: [{ cooper_12min: 30 }, { cooper_12min: 45, push_up: 60 }],
  testGoals: [{ cooper_12min: 3200 }, { cooper_12min: 3000, push_up: 40 }],
  performanceLevel: ['trained', 'elite'],
  trainingAgeYears: [5, 8],
  sessionsPerWeek: [4, 6],
  dominantSide: ['left', 'right'],
  goal: ['Text', 'Anderer Text'],
  constraints: ['Text', 'Anderer Text'],
  competition: [{ name: 'Lauf', on: '2027-05-01' }, { name: '', on: '2027-06-01' }],
  weeklyTarget: [{ sessions: 4, loadAU: 900 }, { sessions: 5, loadAU: null }],
  // Ohne Leerzustand: «geleert» heisst hier zurück auf die Vorgabe.
  locale: ['fr', 'da'],
  unitSystem: ['imperial', 'metric'],
  remindersEnabled: [true, false],
}

export const PROFIL_LEER = emptyAthlete().profile as unknown as Record<string, unknown>
