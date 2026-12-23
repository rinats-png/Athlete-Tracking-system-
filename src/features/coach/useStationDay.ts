import { useState } from 'react'
import { testDaysFor } from '@/domain/testDay'
import type { StoredTestDay } from '@/lib/store/localStore'
import { draftKeyFor, peekDraft } from './groupDraft'

/** In der Adresse und als Wahl: ausdrücklich ohne Testtag, auch wenn es an dem Datum welche gibt. */
export const NO_DAY = 'ohne'

/**
 * Auf welchem Testtag der Bildschirm steht. Verschwindet er von aussen (gelöscht,
 * anderes Datum, Station gestrichen), bleibt der Schlüssel stehen und `lost` ist
 * wahr: nie still auf einen anderen springen, sonst träfen Werte und Gerät des
 * einen auf den anderen. Gewechselt wird nur durch eine Handlung (`setHome`, `follow`).
 */
export function useStationDay(testDays: StoredTestDay[], slug: string, day: string, wanted: string | null, busy = false) {
  const [home, setHome] = useState<string | null>(() => {
    const matches = testDaysFor(testDays, day, slug)
    if (wanted === NO_DAY) return wanted
    if (wanted && (matches.some((d) => d.id === wanted) || Object.keys(peekDraft(draftKeyFor(slug, day, wanted))).length > 0)) return wanted
    return matches[0]?.id ?? null
  })
  const dayPlans = testDaysFor(testDays, day, slug)
  // Ein Testtag taucht erst auf: wer schon tippt, bleibt ohne.
  if (home == null && dayPlans[0]) setHome(busy ? NO_DAY : dayPlans[0].id)
  const id = home ?? dayPlans[0]?.id ?? null
  const dayPlan = id === NO_DAY ? undefined : dayPlans.find((d) => d.id === id)
  const lost = id != null && id !== NO_DAY && !dayPlan
  const draftKey = draftKeyFor(slug, day, id === NO_DAY ? null : id)

  /** Der Mensch wählt Datum oder Station: den Testtag behalten, wenn er passt. */
  const follow = (nextSlug: string, nextDay: string) => {
    const matches = testDaysFor(testDays, nextDay, nextSlug)
    const next = matches.find((d) => d.id === home) ?? matches[0]
    setHome(next?.id ?? null)
    return { plan: next, key: draftKeyFor(nextSlug, nextDay, next?.id) }
  }

  return { home, setHome, follow, dayPlan, dayPlans, lost, draftKey }
}
