import { adviceModeOf, type PlanMode } from '@/domain/planMode'

/**
 * In welchem Modus darf dieser Bau von sich aus etwas empfehlen, das auf die
 * Person zugeschnitten ist (Betreiberentscheidung 08, Nr. 10)? Eigener
 * Bau-Schalter, Vorgabe aus: `VITE_TRAINING_PLAN=preview` allein genügt nicht.
 */
export const adviceMode = (): PlanMode => adviceModeOf(import.meta.env?.VITE_TRAINING_PLAN, import.meta.env?.VITE_PLAN_ADVICE)
