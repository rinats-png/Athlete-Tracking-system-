import type { Muscle } from '@/data/exercises'

/**
 * Welche Flächen der Körperumrisse (`bodyMapPaths.ts`) zu welcher Muskelgruppe
 * des Trainingslogs gehören. Nur Nachschlagetabelle.
 *
 * Der Katalog kennt je Übung EINEN Primärmuskel (`data/exercises.ts`); die
 * Karte färbt deshalb grob: «Beine» sind Quadrizeps, Beinbeuger und
 * Adduktoren zugleich. «Nacken» steht für Shrugs und liegt auf dem Trapez.
 * Ganzkörper und Ausdauer haben keine Fläche und stehen nur in den Balken.
 */
export const REGIONS_OF_MUSCLE: Partial<Record<Muscle, string[]>> = {
  chest: ['chest'],
  shoulders: ['deltoids'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  core: ['abs', 'obliques'],
  back: ['upperBack', 'rhomboids'],
  lower_back: ['lowerBack'],
  neck: ['trapezius', 'neck'],
  glutes: ['gluteal'],
  legs: ['quadriceps', 'hamstring', 'adductors'],
  calves: ['calves'],
}

/** Flächen, die kein Muskel sind: werden als Körper gezeichnet, nie gefärbt. */
export const BODY_ONLY = new Set(['head', 'hair', 'hands', 'feet', 'knees', 'ankles'])
