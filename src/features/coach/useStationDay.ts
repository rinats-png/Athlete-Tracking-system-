import { useState } from 'react'
import { testDaysFor } from '@/domain/testDay'
import type { StoredTestDay } from '@/lib/store/localStore'
import { draftKeyFor, readDraft } from './groupDraft'

/** In der Adresse und als Wahl: ausdrücklich ohne Testtag, auch wenn es an dem Datum welche gibt. */
export const NO_DAY = 'ohne'

/**
 * Auf welchem Testtag der Bildschirm steht. Einmal zugeordnet (Testtag oder «ohne
 * Testtag»), bleibt es dabei: nichts wechselt von selbst, auch nicht, wenn ein
 * Testtag auf das Datum verlegt wird. Verschwindet er von aussen, ist `lost` wahr.
 * Gewechselt wird nur durch eine Handlung (`setHome`, `follow`).
 */
export function useStationDay(testDays: StoredTestDay[], slug: string, day: string, wanted: string | null) {
  const [home, setHome] = useState<string | null>(() => {
    if (!slug) return null
    const matches = testDaysFor(testDays, day, slug)
    if (wanted === NO_DAY) return wanted
    if (wanted && (matches.some((d) => d.id === wanted) || Object.keys(readDraft(draftKeyFor(slug, day, wanted))).length > 0)) return wanted
    return matches[0]?.id ?? NO_DAY
  })
  const dayPlans = testDaysFor(testDays, day, slug)
  // Nach «Eingaben verwerfen» (null) wird einmal neu zugeordnet.
  if (home == null && slug) setHome(dayPlans[0]?.id ?? NO_DAY)
  const id = home ?? dayPlans[0]?.id ?? NO_DAY
  const dayPlan = id === NO_DAY ? undefined : dayPlans.find((d) => d.id === id)
  const lost = !!slug && id !== NO_DAY && !dayPlan
  const draftKey = draftKeyFor(slug, day, id === NO_DAY ? null : id)

  /** Der Mensch wählt Datum oder Station: den Testtag behalten, wenn er passt. */
  const follow = (nextSlug: string, nextDay: string) => {
    const matches = testDaysFor(testDays, nextDay, nextSlug)
    const next = matches.find((d) => d.id === home) ?? matches[0]
    setHome(nextSlug ? (next?.id ?? NO_DAY) : null)
  }

  return { home, setHome, follow, dayPlan, dayPlans, lost, draftKey }
}
