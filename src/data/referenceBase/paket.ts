import type { ReferenzEintrag } from './schema'

/**
 * Die Referenzbasis, wie sie im ausgelieferten Paket steht: Listen statt
 * benannter Felder, gemeinsame Angaben je Gruppe und Perzentilleisten nur
 * einmal. Geschrieben beim Bau (`scripts/referenzpaket.ts`), der dabei prüft,
 * dass jeder Vergleich gleich bleibt; gelesen nur im gebauten Paket.
 *
 * Achtung: Der Typ verspricht mehr, als das Paket trägt. Es fehlen die
 * Prüfangaben und bei Perzentilen Mittelwert, Streuung und Median. Liest
 * `referencesBase.ts` künftig ein weiteres Feld, gehört es hierher und in
 * `gemeinsam`; ausserhalb davon liest die App keine Basiseinträge.
 */
export interface Paket {
  /** Gemeinsame Angaben je Gruppe; ein Feld aus `LEER`, das fehlt, ist `null`. */
  gruppen: object[]
  /** Perzentilleisten, zum Beispiel [10, 25, 50, 75, 90]. */
  leisten: number[][]
  zeilen: Zeile[]
}

type Statistik = ReferenzEintrag['statistik']
type Alter = ReferenzEintrag['alter']

export type Zeile = [
  gruppe: number, id: string, altersart: Alter['art'], von: number | null, bis: number | null,
  geschlecht: ReferenzEintrag['geschlecht'], n: number | null,
  /** Perzentile: Leiste, Werte, gesperrte Stützstellen, Vertrauensbereich des Medians. Sonst die Statistik selbst. */
  statistik: [number, number[], unknown?, unknown?] | object,
]

const LEER = { sport: null, disziplin: null, niveau: null, position: null, gewichtsklasse: null, koerpergewichtKg: null }

export function entpackt({ gruppen, leisten, zeilen }: Paket): ReferenzEintrag[] {
  return zeilen.map(([g, id, art, min, max, geschlecht, n, s]) => ({
    ...LEER,
    ...gruppen[g],
    id,
    alter: { art, min, max, annahme: (gruppen[g] as { altersannahme?: string }).altersannahme ?? null },
    geschlecht,
    n,
    statistik: Array.isArray(s)
      ? {
          art: 'perzentile',
          werte: (s[1] as number[]).map((wert, i) => ({ p: leisten[s[0] as number][i], wert })),
          ...(s[2] ? { gesperrt: s[2] } : {}),
          ...(s[3] ? { medianKi95: s[3] } : {}),
        }
      : (s as Statistik),
  })) as unknown as ReferenzEintrag[]
}
