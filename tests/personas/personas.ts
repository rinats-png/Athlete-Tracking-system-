/**
 * 120 ERFUNDENE Personas für die 12-Wochen-Simulation.
 *
 * Rolle, Sportart, Alter, Sprache, Erfahrung und Barriere stammen aus der
 * Matrix der vorbereiteten Kampagne (`docs/sprint/pilot/KAMPAGNE-120.md`), damit
 * es nur eine Liste gibt. Alles Weitere (Geschlecht, Geburtstag, Verhalten,
 * Schmerz, Pause, Widerruf, Werte) würfelt ein fester Startwert. Keine Namen,
 * keine echten Menschen, keine Nutzerdaten.
 *
 * Sprache, Gerät und Barriere wirken in dieser Simulation NICHT: geprüft wird
 * nur die Fachlogik ohne Oberfläche.
 */
import { readFileSync } from 'node:fs'

export const SEED = 20261226

/** mulberry32: kleiner, deterministischer Zufallsgenerator (wie in r11-langzeit). */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Experience = 'Einsteiger' | 'gelegentlich' | 'regelmässig' | 'leistungsorientiert'

export interface Persona {
  id: string
  seed: number
  role: 'Athlet' | 'Coach'
  sport: string
  age: number
  language: string
  device: string
  experience: Experience
  barrier: string
  sex: 'female' | 'male'
  /** null: die Angabe fehlt (freiwillig im Profil). */
  birthDate: string | null
  perWeek: number
  /** Bibliotheksplan statt nur freiem Training. */
  plan: string | null
  /** Trifft gern das obere Ende mit derselben Last: löst Steigerungsregeln aus. */
  steady: boolean
  painRate: number
  /** Wochen [von, bis) ohne Training. */
  pause: [number, number] | null
  /** Testwerte ab Woche 8: stabil, Sprung nach oben oder Einbruch. */
  course: 'stabil' | 'besser' | 'schlechter'
  /** Woche, in der eine Einwilligung widerrufen wird. */
  withdrawWeek: number | null
  /** Coach: so viele eigene (ebenso erfundene) Athleten. */
  roster: number
}

/** Erster Simulationstag (ein Montag). */
export const START = '2027-01-04'
export const WEEKS = 12

const PLANS: Record<Experience, string[]> = {
  Einsteiger: ['PLN_GENFIT_FOUNDATION_8W', 'PLN_STR_BASE_8W'],
  gelegentlich: ['PLN_GENFIT_ALLROUND_12W', 'PLN_HYP_GK_8W'],
  regelmässig: ['PLN_STR_UL_10W', 'PLN_HYP_PPL_12W'],
  leistungsorientiert: ['PLN_PL_OFFSEASON_10W', 'PLN_HYROX_PERF_12W', 'PLN_STR_UL_10W'],
}
const PER_WEEK: Record<Experience, number> = { Einsteiger: 2, gelegentlich: 2, regelmässig: 4, leistungsorientiert: 5 }

export function loadPersonas(): Persona[] {
  const doc = readFileSync(new URL('../../docs/sprint/pilot/KAMPAGNE-120.md', import.meta.url), 'utf8')
  return doc
    .split('\n')
    .filter((line) => /^\| K\d{3} \|/.test(line))
    .map((line, i) => {
      const [id, role, sport, age, language, device, experience, barrier] = line.split('|').slice(1, -1).map((c) => c.trim().replaceAll('`', ''))
      const rnd = mulberry32(SEED + i)
      const exp = experience as Experience
      const years = Number(age)
      // Jede zwölfte erwachsene Person lässt das Geburtsdatum weg.
      const noBirth = years >= 18 && i % 12 === 5
      const month = 1 + Math.floor(rnd() * 12)
      const birthYear = 2027 - years - 1
      const plans = PLANS[exp]
      return {
        id,
        seed: SEED + 1000 + i,
        role: role as Persona['role'],
        sport,
        age: years,
        language,
        device,
        experience: exp,
        barrier,
        sex: rnd() < 0.5 ? 'female' : 'male',
        birthDate: noBirth ? null : `${birthYear}-${String(month).padStart(2, '0')}-15`,
        perWeek: PER_WEEK[exp],
        plan: rnd() < 0.7 ? plans[Math.floor(rnd() * plans.length)] : null,
        steady: rnd() < 0.5,
        painRate: rnd() < 0.3 ? 0.08 : 0,
        pause: rnd() < 0.2 ? [5, 8] : null,
        course: (['stabil', 'stabil', 'besser', 'schlechter'] as const)[Math.floor(rnd() * 4)],
        withdrawWeek: rnd() < 0.25 ? 4 + Math.floor(rnd() * 6) : null,
        roster: role === 'Coach' ? 4 + Math.floor(rnd() * 5) : 0,
      } satisfies Persona
    })
}
