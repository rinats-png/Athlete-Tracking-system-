/**
 * R13.22-N: Ursachenmatrix Fall für Fall — jede Negativ-Fehlzählung des Prüfsatzes
 * (V-Prüfsatz Entwicklung + Kalibrierung) mit tatsächlicher Bewegung, gewählter und
 * fälschlich erkannter Übung, beteiligten Gelenken, auslösender Regel, Bewegungsphase,
 * Sichtbarkeit, Anzahl, und möglicher Gegenmaßnahme. Aus dem Zwischenspeicher von
 * `tabelle.mjs`; Zusatzdaten (Episoden der Autoren) aus den vorbereiteten Sätzen.
 */
import { ladeSatz, pruefsatz } from '../mehrfach/pruefsatz.mjs'

export const REGEL_NAME = { back_squat: 'Kniebeuge (Langhantel hinten)', front_squat: 'Frontkniebeuge / Goblet-Kniebeuge', deadlift: 'Kreuzheben', hip_hinge: 'Hip Hinge / Rumänisches Kreuzheben', lunge: 'Ausfallschritt', kettlebell_swing: 'Kettlebell-Schwung' }
export const BEWEGUNG_NAME = {
  standing_leg_raise: 'Stehendes Beinheben (UI-PRMD m06, ein Bein gestreckt seitlich/vorn angehoben, anderes Bein trägt)',
  side_lunge: 'Seitausfallschritt (UI-PRMD m04, Schritt zur Seite, ein Knie beugt)',
  goblet_kniebeuge: 'Goblet-Kniebeuge (Ermüdungssatz, veränderte Aufnahme)',
}
export const POSENMODELL = {
  M: 'keines: Marker eines Bewegungsmesssystems (100 Hz) → 33 Punkte → Lochkamera + Rauschen σ 0,4 % (Annahme)',
  F: 'keines: Vicon-Marker (100 Hz) → 33 Punkte → Lochkamera + Rauschen σ 0,4 % (Annahme)',
  S: 'keines: Generator (tests/motion), Punkte direkt',
}
const WINKEL = { knee: 'Knie', hip: 'Hüfte', elbow: 'Ellbogen', shoulder: 'Schulter', trunk: 'Rumpf' }
const SEITE = ['links', 'rechts']
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10)
const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100)
const mittel = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null)

function phaseF(satz, fall, rep) {
  const q = ladeSatz('F', satz)
  const t0 = q.meta.t0
  const a = rep.startT + t0
  const b = rep.endT + t0
  let best = null
  q.meta.wiederholungen.forEach((w, j) => {
    const ov = Math.min(b, w.ende) - Math.max(a, w.beginn)
    if (ov > 0 && (!best || ov > best.ov)) best = { j, ov, w }
  })
  if (!best) return `zwischen den Episoden der Autoren (${r2(rep.startT)}–${r2(rep.endT)} s)`
  const L = best.w.ende - best.w.beginn
  return `Episode ${best.j + 1} von ${q.meta.wiederholungen.length} (Weg ${Math.round(((Math.max(a, best.w.beginn) - best.w.beginn) / L) * 100)}–${Math.round(((Math.min(b, best.w.ende) - best.w.beginn) / L) * 100)} %), Dauer ${r2(rep.endT - rep.startT)} s`
}

function phaseAllg(f, rep) {
  if (f.abschnitte?.length) {
    const a = f.abschnitte.find((x) => rep.zaehlT >= x.von && rep.zaehlT < x.bis)
    if (a) return `Generator-Abschnitt «${a.art}» (${r2(a.von)}–${r2(a.bis)} s), Zählung bei ${r2(rep.zaehlT)} s`
    return `außerhalb markierter Abschnitte, Zählung bei ${r2(rep.zaehlT)} s`
  }
  const teile = f.markiert.filter((m) => m.vollstaendig === false).sort((a, b) => a.start - b.start)
  const j = teile.findIndex((m) => rep.zaehlT >= m.start && rep.zaehlT <= m.ende + 1)
  if (j >= 0) {
    const anteil = f.kategorie === 'nur_abbruch' ? [50, 30][j] : f.kategorie === 'federn' ? 15 : null
    return `abgebrochene Wiederholung ${j + 1} von ${teile.length}${anteil ? ` (Abstieg bis ${anteil} % der Abstiegszeit, dann zurück)` : ''}, Dauer ${r2(rep.endT - rep.startT)} s`
  }
  return `Zählung bei ${r2(rep.zaehlT)} s`
}

function gelenke(info, r) {
  const m = r.m ?? {}
  const teile = [`Zählwinkel ${WINKEL[info?.zaehlt] ?? info?.zaehlt ?? '?'} (Seite ${r.seite == null ? '?' : SEITE[r.seite]}, Umfang ${r.rom}°)`]
  if (m.knieUmfang != null) teile.push(`Knie ${r1(m.knieUmfang)}°`)
  if (m.huefteUmfang != null) teile.push(`Hüfte ${r1(m.huefteUmfang)}°`)
  if (m.rumpfUmfang != null) teile.push(`Rumpfneigung ${r1(m.rumpfUmfang)}°`)
  if (m.abhebenMax != null && m.abhebenMax > 0.3) teile.push(`ein Fuß hebt ${r2(m.abhebenMax)} Rumpflängen ab`)
  if (m.kniePaar != null && m.kniePaar < 0.7) teile.push(`Beine ungleich (Kniewinkelumfang kleiner/größer = ${r2(m.kniePaar)})`)
  return teile.join('; ')
}

function ausloesend(r) {
  const erf = r.merkmale.filter((x) => x[2] === true).map((x) => `${x[0]}${x[1] != null ? '=' + r2(x[1]) : ''}`)
  const nicht = r.merkmale.filter((x) => x[2] === null).map((x) => x[0])
  return `Zählwinkel-Zyklus mit Umfang ${r.rom}° (Mindestumfang der Regel erfüllt); Bewegungsmodell erfüllt: ${erf.join(', ') || 'keine Pflichtmerkmale'}${nicht.length ? `; nicht messbar (entscheidet nicht): ${nicht.join(', ')}` : ''}`
}

/** Mögliche Gegenmaßnahme aus Rolle, Stufe-1-Urteil und Familie. */
function massnahme(f, reps, entscheide) {
  const rolle = reps[0]._rolle
  if (rolle === 'neg_teil') return 'Stufe 2 (Teilwiederholungsschutz): relativer Umfang gegen bisherige Wiederholungen bzw. Mindesttiefe je Regel; die Bewegung ist mit der Übung vereinbar, nur nicht vollständig (R13.22-T). Stufe 1 ist nicht zuständig.'
  const grund = entscheide.filter((d) => d && !d.ok).map((d) => d.grund)
  if (grund.length === reps.length) return `Stufe 1 (regelbasiert, in der Falte ohne diese Person angepasst) verwirft alle ${reps.length} Zählungen: ${[...new Set(grund)].join(', ')}`
  if (grund.length) return `Stufe 1 verwirft ${grund.length} von ${reps.length} Zählungen (${[...new Set(grund)].join(', ')}); Rest bleibt`
  if (f.uebung === 'side_lunge') return 'Mit den Merkmalen aus Seitenansicht nicht trennbar (Kniewinkel beider Beine ähnlich, Füße am Boden, Hüfte sinkt wie bei der Kniebeuge). Nötig: Frontalansicht (Beinasymmetrie, Fußabstand quer) oder Tiefenschätzung; bis dahin als «Vorschlag – bitte bestätigen» ausweisen.'
  if (f.kategorie === 'stoerung') return 'Einzelner Zyklus ohne Satzkontext; Aufheben, Ablegen und Hinsetzen sind in der Kinematik von einer Kniebeuge/Hüftbeuge nicht zu trennen. Nötig: Satzkontext (Wiederholung ähnlicher Zyklen, Hantel sichtbar) oder Bestätigung durch die Person.'
  return 'Mit den vorhandenen Merkmalen nicht trennbar; Kandidaten: zusätzliche Merkmale oder Bestätigung durch die Person.'
}

/** Eine Zeile je Fall mit mindestens einer Zählung (negativ, ohne verwandte Regel). */
export async function ursachenZeilen(tab, { rollen, bruecke, dec = null, key = null } = {}) {
  const faelle = await pruefsatz({ gruppen: ['entwicklung', 'kalibrierung'] })
  const nachId = new Map(faelle.map((x) => [x.id, x]))
  const out = []
  for (const f of tab.faelle) {
    if (f.klasse !== 'negativ' || !f.reps.length) continue
    const quelle = nachId.get(f.id)
    const info = bruecke?.regelInfo ? bruecke.regelInfo(f.regel) : null
    const reps = f.reps.map((r, i) => ({ ...r, _rolle: rollen(f, r), _urteil: dec ? dec.get(key({ fall: f.id, i })) : null }))
    const sicht = mittel(reps.map((r) => r.sichtbarkeit).filter((x) => x != null))
    const fern = mittel(reps.map((r) => r.m?.sichtFern).filter((x) => x != null))
    out.push({
      fall: f.id,
      herkunft: f.herkunft,
      quelle: f.quelle,
      gruppe: f.gruppe,
      person: f.person,
      kategorie: f.kategorie,
      ausgefuehrteBewegung: BEWEGUNG_NAME[f.uebung] ?? f.beschreibung ?? f.uebung,
      gewaehlteRegel: `${f.regel} (${REGEL_NAME[f.regel] ?? f.regel})`,
      faelschlichErkannteUebung: `${REGEL_NAME[f.regel] ?? f.regel} — Zählregel «${f.regel}» (Zählwinkel ${WINKEL[info?.zaehlt] ?? info?.zaehlt ?? '?'}) hat die Bewegung als Wiederholung gewertet`,
      posenmodell: POSENMODELL[f.quelle],
      perspektive: f.perspektive,
      beteiligteGelenke: [...new Set(reps.map((r) => gelenke(info, r)))].slice(0, 2).join(' | '),
      ausloesendeRegel: ausloesend(reps[0]),
      bewegungsphase: reps.map((r) => (f.quelle === 'F' ? phaseF(quelle.satz, f, r) : phaseAllg(f, r))).slice(0, 4).join(' | '),
      sichtbarkeit: { zyklus: r2(sicht), schlechtereSeite: r2(fern), ansicht: reps[0].ansicht, ansichtAnteil: reps[0].ansichtAnteil },
      anzahlFehlzaehlungen: f.reps.length,
      dauerS: f.dauerS,
      rolle: reps[0]._rolle,
      stufe1: dec ? { entfernt: reps.filter((r) => r._urteil && !r._urteil.ok).length, gruende: [...new Set(reps.filter((r) => r._urteil && !r._urteil.ok).map((r) => r._urteil.grund))] } : null,
      gegenmassnahme: massnahme(f, reps, reps.map((r) => r._urteil)),
    })
  }
  return out
}

const csvZelle = (x) => {
  const s = typeof x === 'object' && x != null ? JSON.stringify(x) : String(x ?? '')
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export function alsCsv(zeilen) {
  const k = Object.keys(zeilen[0])
  return [k.join(';'), ...zeilen.map((z) => k.map((c) => csvZelle(z[c])).join(';'))].join('\n') + '\n'
}
