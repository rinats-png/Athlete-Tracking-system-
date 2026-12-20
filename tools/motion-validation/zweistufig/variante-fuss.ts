/**
 * Variante «zweistufig-fuss» für den Mehrfach-Prüfsatz (R13.20-V-Schnittstelle):
 * Stufe 2 ist der unveränderte App-Zähler, davor Stufe 1 «Bewegung mit der gewählten
 * Übung vereinbar?» in der vorab festgelegten Fassung «fuss» (anhaltendes Abheben eines
 * Fußes über 0,5 Rumpflängen). Stufe 1 entfernt nur Zählungen, sie fügt nie welche hinzu.
 *
 *   npm run motion:mehrfach -- --variante tools/motion-validation/zweistufig/variante-fuss.ts --name zweistufig-fuss
 *
 * Nur für den Prüfstand; der Produktcode ändert sich dadurch nicht.
 */
import { analysiere } from './bruecke'
// @ts-expect-error reines JS-Modul ohne Typen
import { entscheide, trainiere } from './stufe1.mjs'

export const name = 'zweistufig-fuss'

const modell = trainiere('fuss', [], [])

export function zaehle(bilder: readonly { t: number; punkte: { x: number; y: number; visibility?: number }[] | null }[], o: { regel: string; seitenverhaeltnis: number }) {
  const a = analysiere(bilder as never, o)
  const ok = a.gezaehlt.map((z) => (entscheide(modell, o.regel, z.m) as { ok: boolean }).ok)
  const ereignisse = a.ereignisse.filter((_, j) => ok[j])
  const wdh = a.gezaehlt.filter((_, j) => ok[j]).map((z) => ({ startT: z.startT, turnT: z.turnT, endT: z.endT }))
  const nb = a.verworfen.filter((z) => ['view', 'oblique', 'occluded', 'lowVisibility', 'fewFrames', 'workingHandMissing'].includes(z.grund ?? ''))
  const abgelehnt = a.ereignisse.length === 0 && nb.length > 0 ? nb[0].grund : null
  return { ereignisse, wdh, abgelehnt, verworfen: a.verworfen.map((z) => ({ t: z.endT, urteil: 'passtNicht', grund: z.grund ?? '–' })) }
}
