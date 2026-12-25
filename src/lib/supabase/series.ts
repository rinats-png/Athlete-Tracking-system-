import type { StoredAthlete } from '@/lib/store/localStore'
import { SERIES_AREAS } from '@/domain/syncRecords'

/**
 * Was vom Athleten ins Dokument auf dem Server gehört — und was nicht.
 *
 * Tagebuch, Einheiten, Entscheidungen und Mahlzeiten liegen dort als je eine
 * Zeile (`domain/syncSeries.ts`): sonst wüchse das Dokument mit jedem Tag.
 * Importierte Aktivitäten und die Gesundheitsschicht bleiben auf dem Gerät.
 */

/**
 * Die Gesundheitsschicht (S5) aus einem Dokument entfernen.
 *
 * DIESE DATEN VERLASSEN DAS GERAET NICHT. Sie sind besondere Kategorien nach
 * Art. 9 DSGVO; eine Zweitschrift auf dem Server braucht Ende-zu-Ende-
 * Verschluesselung mit einem Schluessel, den der Nutzer haelt, und die ist
 * nicht gebaut (docs/rechtspruefung-art9-mdr.md §4). Bis dahin bleiben sie
 * lokal — und der Export bleibt die Sicherung, die dem Nutzer gehoert (§32).
 *
 * Das steht hier und nicht im Bildschirm, damit es KEINEN Weg gibt, sie
 * versehentlich mitzuschicken: jeder Schreibvorgang geht durch diese Stelle.
 */
export function stripHealth(athlete: StoredAthlete): StoredAthlete {
  return {
    ...athlete,
    health: { consents: [], labs: [], symptoms: [], cycle: [], selfImage: [], meds: [], photos: [], trainingKcalPerDay: null, updatedAt: null },
    peakWeeks: [],
  }
}

/**
 * Das Dokument OHNE Zeitreihen und OHNE Gesundheitsschicht — das, was in athlete_documents liegt.
 *
 * Auch ohne die Listen des Tagebuchs (`tage`): Darin stehen Schlaf und Befinden noch einmal, samt früheren und strittigen
 * Werten. Sie reisen nur in der Zeile ihres Tages, und dort nur mit Einwilligung. Das Feld fehlt ganz, statt leer zu sein.
 */
export function stripSeries(athlete: StoredAthlete): StoredAthlete {
  const { tage: _lists, uid: _column, ...rest } = athlete
  return stripHealth({ ...rest, diary: [], workouts: [], decisions: [], meals: [], activities: [] } as unknown as StoredAthlete)
}

/** Ob ein Dokument vom Server noch Zeitreihen trägt — aus der Zeit vor dieser Trennung. */
export function carriesSeries(document: unknown): boolean {
  if (!document || typeof document !== 'object') return false
  return SERIES_AREAS.some((area) => {
    const list = (document as Record<string, unknown>)[area]
    return Array.isArray(list) && list.length > 0
  })
}
