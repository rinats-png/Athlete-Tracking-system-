import { consentStatus } from '@/domain/consent'
import { useBilling } from '@/features/billing/BillingProvider'
import { useAppData } from '@/lib/store/AppDataProvider'
import type { StoredAthlete, StoredTestDay } from '@/lib/store/localStore'
import { variantValues } from '@/domain/testVariantEntry'
import type { TestDefinition } from '@/data/testCatalog'

/**
 * Ein Schreibvorgang für eine Station (Gruppentest und Testtag): dieselben
 * Sperren auf beiden Wegen, sonst wäre die Regel nur auf einem eingehalten.
 */
export function useStationSave() {
  const { recordForGroup } = useAppData()
  const billing = useBilling()
  // Bei einem nachweislich minderjaehrigen Athleten ohne Einwilligung wird
  // nicht geschrieben; nach abgelaufener Frist neue Athleten erst nach dem
  // Stufenwechsel (wer im Abojahr schon gezählt ist, wird weiter gemessen).
  const blocked = (athlete: StoredAthlete) => !consentStatus(athlete).mayRecord || !billing.mayMeasure(athlete)

  const save = (
    athletes: StoredAthlete[],
    test: TestDefinition,
    day: string,
    // Zahl = Leitwert; Objekt = Rohwerte eines errechneten Leitwerts.
    entries: Record<string, number | Record<string, number> | null>,
    plan: StoredTestDay | null | undefined,
    method: string | null,
    variant: Record<string, number | null> = {},
  ): number => {
    const performedAt = new Date(`${day}T12:00:00`).toISOString()
    // Die Werte stehen je Personen-ID — die Aktion schreibt sie in EINEM Vorgang.
    const values: Record<string, Record<string, number>> = {}
    for (const athlete of athletes) {
      const value = entries[athlete.id]
      if (value == null || blocked(athlete)) continue
      values[athlete.id] = { ...(typeof value === 'number' ? { [test.primaryMetric]: value } : value), ...variantValues(test.slug, variant) }
    }
    // Die Bedingungen des Testtags gelten für jeden Wert dieses Tages. Ohne
    // sie stünde später an jedem Vergleich «Bedingungen unbekannt», obwohl
    // sie einmal erfasst wurden.
    return recordForGroup(test.slug, performedAt, values, plan?.conditions, method)
  }

  return { save, blocked, limit: billing.limit }
}
