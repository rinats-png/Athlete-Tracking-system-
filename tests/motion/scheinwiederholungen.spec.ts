import { expect, test } from '@playwright/test'
import { negativsatz, type SFall } from '../../tools/motion-validation/scheinwdh/negativsatz'
import { vergleicheZaehlung } from '../../src/domain/motionValidation'
import { alleRegeln, zaehle } from './zaehler'

/**
 * Scheinwiederholungen (R13.22-S): der eingefrorene Negativsatz
 * (`tools/motion-validation/scheinwdh/negativsatz.ts`, Keime ab 9000, Umfang «klein») gegen den PRODUKTWEG
 * (Vorverarbeitung → `countPrepared`, wie die App). Zählung nach Zeit (`vergleicheZaehlung`): eine gezählte
 * Scheinbewegung neben einer verworfenen echten Wiederholung ist falsch positiv UND übersehen.
 *
 * - Negativ: Stillstand (30/60 s), Seitentausch, wandernde ferne Seite, Kamera einrichten, Vorbeilaufende,
 *   Personenwechsel, teilweise verdeckte Gelenke, Kameraverwackeln → 0 Zählungen.
 * - Positivkontrollen: schnelle gültige Sätze (Tempo 0,45; Kettlebell-Schwung 0,36–0,44 s), Verwackeln,
 *   Aussetzer, Vorbeilaufende → alle Wiederholungen richtig und nach Zeit zugeordnet. Keine pauschale
 *   Mindestdauer: ein fester Wert von 0,5 s löschte 24 von 144 schnellen Wiederholungen (docs/r13/r13-20-erkennung.md).
 * - Seitenflackern in Ruhe: deutlich weniger Scheinzählungen als vor R13.22-S (32 → 7 im Satz «klein»), Rest als Grenze.
 * - Bekannte Grenzen als erwartetes Scheitern (`test.fail`, nicht gelockert): Hantel aufnehmen/ablegen, Positionswechsel,
 *   Vor-/Nachbereitung sind echte Beugungen (Sache der Übungsprüfung R13.22-N); ein Flacker-Rest bleibt.
 *
 * `KYDON_NO_SERVER=1` genügt (kein Browser).
 */

const regeln = new Map(alleRegeln().map((r) => [r.id, r]))
// «klein» hat keinen Kettlebell-Schwung (erst im Umfang «voll»): die schnellen Schwünge (Tempo 0,4) kommen von dort, zwei Personen.
const SATZ: SFall[] = [...negativsatz('klein'), ...negativsatz('voll').filter((f) => f.gruppe === 'kb_schnell').slice(0, 2)]

function lauf(f: SFall) {
  const a = f.bauen()
  const marken = a.wahrheit.wiederholungen.map((w) => ({ start: w.start, ende: w.ende, vollstaendig: w.vollstaendig }))
  const abschnitte = a.wahrheit.abschnitte.map((s) => ({ art: s.art, von: s.von, bis: s.bis }))
  return f.regeln.map((rid) => {
    const z = zaehle(a, regeln.get(rid)!, false)
    return { rid, c: vergleicheZaehlung(marken, z.ereignisse, { abschnitte }) }
  })
}
const gruppe = (g: string) => SATZ.filter((f) => f.gruppe === g)
const fpGruppe = (g: string) => gruppe(g).flatMap(lauf).reduce((s, r) => s + r.c.falschPositiv, 0)

const NULL_FP = ['still30', 'still60', 'seitentausch_ruhe', 'fernseite_wandert', 'kamera_einrichten', 'vorbeilaufend', 'personenwechsel', 'verdeckt_ruhe', 'verwackeln_ruhe']
for (const g of NULL_FP) {
  test(`Negativ ${g}: keine Scheinwiederholung`, () => {
    expect(gruppe(g).length).toBeGreaterThan(0)
    expect(fpGruppe(g)).toBe(0)
  })
}

for (const g of ['standard', 'schnell', 'kb_schnell', 'satz_verwackeln', 'satz_aussetzer', 'satz_vorbeilaufend']) {
  test(`Positivkontrolle ${g}: alle Wiederholungen bleiben, richtig zugeordnet`, () => {
    const rs = gruppe(g).flatMap(lauf)
    expect(rs.length).toBeGreaterThan(0)
    for (const r of rs) {
      expect(r.c.korrekt, `${g}/${r.rid}`).toBe(r.c.wahr)
      expect(r.c.uebersehen, `${g}/${r.rid} übersehen`).toBe(0)
    }
  })
}

test('Seitenflackern in Ruhe: höchstens 12 Scheinzählungen (vor R13.22-S: 32)', () => {
  expect(fpGruppe('seitenwechsel_ruhe')).toBeLessThanOrEqual(12)
})

test('Seitenflackern im Satz: höchstens 8 der 48 echten Wiederholungen gehen verloren (Messartefakte), Scheinzählungen sinken', () => {
  const rs = gruppe('satz_seitenflackern').flatMap(lauf)
  const wahr = rs.reduce((s, r) => s + r.c.wahr, 0)
  const tp = rs.reduce((s, r) => s + r.c.korrekt, 0)
  const fp = rs.reduce((s, r) => s + r.c.falschPositiv, 0)
  expect(wahr).toBe(48)
  expect(tp).toBeGreaterThanOrEqual(40)
  expect(fp).toBeLessThanOrEqual(3)
})

// Bekannte Grenzen: laufen mit, werden nicht gelockert. Sobald behoben, schlägt der Fall an (Markierung entfernen).
for (const [g, grund] of [
  ['seitenwechsel_ruhe', 'Rest: glatte Wanderung der Gelenkpunkte ohne Quellensprung ist von einer flachen echten Wiederholung nicht zu trennen'],
  ['hantel_aufnehmen', 'Aufnehmen ist eine echte Hüftbeugung (Übungsprüfung R13.22-N)'],
  ['hantel_ablegen', 'Ablegen ist eine echte Hüftbeugung (Übungsprüfung R13.22-N)'],
  ['positionswechsel', 'Gehen/Vorbereiten zwischen zwei Sätzen enthält echte Beugungen (R13.22-N)'],
] as const) {
  test.fail(`Grenze ${g}: ${grund}`, () => {
    expect(fpGruppe(g)).toBe(0)
  })
}
