/**
 * R13.20-K · Variante für den Mehrfach-Prüfsatz von R13.20-V
 * (docs/r13/r13-20-mehrfach.md §6). Das Verfahren kommt aus der Umgebung:
 *
 *   KYDON_K_VERFAHREN='{"seite":"stabil","punkte":"roh","grenze":{"art":"fest"},"schutz":{"sprungMax":90}}' \
 *   KYDON_K_NAME=k-stabil-sprung90 \
 *   npm run motion:mehrfach -- --variante tools/motion-validation/varianten/k-variante.mjs --name k-stabil-sprung90
 *
 * Ohne Angabe: App-Seitenwahl, App-Grenzen, kein Schutz (muss dieselben
 * Zahlen liefern wie die Vorlage `kydon-variante.ts`).
 * Kalibrierungsabhängige Grenzen haben hier keine Kalibrierung: es gilt die Kappe.
 */
import { ladeKern } from './bruecke.mjs'
import { proportion } from './datensatz.mjs'
import { gezaehlteZyklen } from './verfahren.mjs'
import { zyklenAus } from './zyklen.mjs'

const k = await ladeKern('synthetik.ts')
const cfg = JSON.parse(process.env.KYDON_K_VERFAHREN || '{}')

export const name = process.env.KYDON_K_NAME || 'k-fest'

export function erzeuge(c = cfg) {
  const opt = { seite: c.seite ?? 'fest', ...(c.punkte === 'plausibel' ? { punkte: 'plausibel' } : {}) }
  const v = { grenze: c.grenze ?? { art: 'fest' }, schutz: c.schutz ?? {} }
  return function zaehle(bilder, o) {
    const z = zyklenAus(k, bilder, o.seitenverhaeltnis, o.regel, opt)
    const u = { regel: o.regel, person: null, proportion: v.grenze.art === 'proportion' ? proportion(bilder, o.seitenverhaeltnis) : null, zyklen: z.zyklen, ersteMitPunkten: z.ersteMitPunkten }
    const gez = gezaehlteZyklen(k, u, v)
    const ev = gez.map((x) => x.zaehlT)
    const verworfen = z.zyklen.filter((x) => !gez.includes(x)).map((x) => ({ t: x.endT, urteil: x.urteil === 'unassessable' ? 'nichtBewertbar' : 'passtNicht', grund: String(x.grund ?? 'verfahren') }))
    const nb = verworfen.filter((x) => x.urteil === 'nichtBewertbar')
    return { ereignisse: ev, wdh: gez.map((x) => ({ startT: x.startT, turnT: x.turnT, endT: x.endT })), abgelehnt: ev.length === 0 && nb.length ? nb[0].grund : null, verworfen }
  }
}

export const zaehle = erzeuge()
