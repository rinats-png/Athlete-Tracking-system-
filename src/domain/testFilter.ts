import type { TestDefinition } from '@/data/testCatalog'
import type { EquipmentId } from '@/data/equipment'
import { timeNeeded } from '@/domain/testPreparation'

/**
 * Verständliche Filter des Testkatalogs, nur aus Merkmalen, die der Katalog
 * führt (Ausrüstungskennungen, Labor, Zeitangaben der Anleitung) oder die aus
 * dem eigenen Bestand stammen (Sportart, gemacht, fällig).
 *
 * «Zu Hause», «Studio», «Verein» und «allein» führt der Katalog nicht; sie
 * stehen deshalb bewusst nicht hier.
 */
export const GEAR_FILTERS = ['noGear', 'weights', 'erg', 'track', 'partner'] as const
export const QUICK_FILTERS = ['sport', 'due', 'done', 'short', ...GEAR_FILTERS] as const
export type QuickFilter = (typeof QUICK_FILTERS)[number]

/** Kein Trainingsgerät: Uhr, Massband, Markierungen, Matte, freie Fläche oder Strecke. */
const LIGHT: ReadonlySet<EquipmentId> = new Set<EquipmentId>(['stopwatch', 'tape_measure', 'cones', 'counter', 'open_space', 'measured_course', 'track', 'audio_protocol', 'screen_device', 'mat'])
const WEIGHTS: ReadonlySet<EquipmentId> = new Set<EquipmentId>(['barbell', 'dumbbells', 'kettlebell', 'trap_bar', 'bench', 'pull_up_bar', 'dip_station'])
const ERGS: ReadonlySet<EquipmentId> = new Set<EquipmentId>(['rowing_erg', 'ski_erg', 'bike_erg', 'treadmill'])

/** Höchstens zehn Minuten, und die Anleitung nennt dafür die ganze Zeit. */
export function underTenMinutes(slug: string): boolean {
  const time = timeNeeded(slug)
  if (!time?.total || time.own || time.extra.length > 0 || time.atLeast || time.noWarmup) return false
  return time.total.hi <= (time.total.unit === 's' ? 600 : 10)
}

export interface QuickContext {
  sportSlugs: ReadonlySet<string>
  doneSlugs: ReadonlySet<string>
  dueSlugs: ReadonlySet<string>
}

export function matchesQuick(test: Pick<TestDefinition, 'slug' | 'equipmentIds' | 'setting'>, key: QuickFilter, context: QuickContext): boolean {
  const groups = test.equipmentIds
  switch (key) {
    case 'sport': return context.sportSlugs.has(test.slug)
    case 'done': return context.doneSlugs.has(test.slug)
    case 'due': return context.dueSlugs.has(test.slug)
    case 'short': return underTenMinutes(test.slug)
    // Jede nötige Gruppe lässt sich ohne Trainingsgerät erfüllen.
    case 'noGear': return test.setting !== 'lab' && groups.every((group) => group.some((id) => LIGHT.has(id)))
    // Eine Gruppe verlangt das Gerät, gleich welche Alternative man nimmt.
    case 'weights': return groups.some((group) => group.every((id) => WEIGHTS.has(id)))
    case 'erg': return groups.some((group) => group.every((id) => ERGS.has(id)))
    case 'track': return groups.some((group) => group.some((id) => id === 'track' || id === 'measured_course'))
    case 'partner': return groups.some((group) => group.length === 1 && group[0] === 'partner')
  }
}
