/**
 * Gegenprobe R13.21-C auf dem Mehrfach-Prüfsatz (R13.20-V): der unveränderte
 * App-Zähler (`mehrfach/kydon-variante.ts`), aber die Sichtbarkeit jedes
 * Punkts vorher abgebildet wie in der Konfidenz-Ablation.
 *
 *   KYDON_KONF_ABB=schwelle:0.3 npm run motion:mehrfach -- \
 *     --variante tools/motion-validation/konfidenz/mehrfach-variante.ts --name r13-21c-schwelle-0.30 --gruppen entwicklung
 *
 * Abbildungen: `roh` (unverändert), `schwelle:<τ>` (1 ab τ, sonst 0), `eins` (immer 1).
 * Fehlt die Sichtbarkeit, gilt sie wie in der App als 1.
 *
 * Aussagekraft: nur für die Sichtbarkeitslogik der Zählung. Die Sichtbarkeit
 * des Prüfsatzes stammt aus der Markerprojektion (M, F: nah/fern) bzw. aus dem
 * Verdeckungsmodell des Generators (S), nicht aus einem Posenmodell.
 */
import { zaehle as kydon } from '../mehrfach/kydon-variante'

const spez = (typeof process !== 'undefined' ? process.env.KYDON_KONF_ABB : undefined) ?? 'roh'

function abbildung(s: string): (v: number) => number {
  if (s === 'roh') return (v) => v
  if (s === 'eins') return () => 1
  const m = /^schwelle:(\d*\.?\d+)$/.exec(s)
  if (m) {
    const tau = Number(m[1])
    return (v) => (v >= tau ? 1 : 0)
  }
  throw new Error(`Unbekannte Abbildung «${s}» (roh | eins | schwelle:<τ>)`)
}

const abb = abbildung(spez)

export const name = `konfidenz-${spez.replace(':', '-')}`

type Punkt = { x: number; y: number; visibility?: number }

export function zaehle(bilder: readonly { t: number; punkte: Punkt[] | null }[], o: { regel: string; seitenverhaeltnis: number }) {
  return kydon(
    bilder.map((b) => ({ t: b.t, punkte: b.punkte ? b.punkte.map((p) => ({ x: p.x, y: p.y, visibility: abb(p.visibility ?? 1) })) : null })),
    o,
  )
}
