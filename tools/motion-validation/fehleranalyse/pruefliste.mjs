#!/usr/bin/env node
/**
 * Prüfliste für Menschen (R13 Nachtrag Punkt 13): NUR die Fälle, die die
 * automatischen Verfahren nicht auflösen – priorisiert, je Fall mit Zeitbereich,
 * konkreter Frage und Grund.
 *
 * Aufgelöst (nicht in der Liste) ist ein Fall, wenn die feste Ursachenregel mit
 * Sicherheit «hoch» greift und keine andere Quelle widerspricht – z. B. eine
 * Vergleichsregel, die einen Start im Stand verlangt, oder eine knapp verfehlte
 * Modellanforderung bei Referenz «1 Wiederholung». Offen bleiben:
 *  - Hauptursache «unklar» oder nur mit Sicherheit «niedrig»/«mittel»
 *  - Trackingverlust, geringe Sichtbarkeit oder unpassende Ansicht bei der
 *    produktiven Regel (ist das Video überhaupt auswertbar?)
 *  - Widerspruch einer blinden visuellen Prüfung zur Referenz (_blind/_vergleiche)
 *
 * Ausgaben:
 *   lokal  /home/user/kydon-daten/_video/pruefliste.json  (mit Bildpfaden)
 *   Repo   docs/r13/pruefliste-mensch.md                  (anonymisierte Kennungen, ohne Bilder)
 *
 *   node tools/motion-validation/fehleranalyse/pruefliste.mjs [--bericht]
 */
import path from 'node:path'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { BLIND, leseJson, schreibeJson, VIDEO_AUS } from '../video/lib.mjs'

const FRAGEN = {
  unklar: 'Wie viele vollständige Wiederholungen sind im Zeitbereich zu sehen, und wo liegen Beginn und Ende?',
  trackingverlust: 'Ist die Person im Zeitbereich vollständig sichtbar (Schulter, Hüfte, Knie, Sprunggelenk)? Ist das Video auswertbar?',
  sichtbarkeit_niedrig: 'Sind Schulter, Hüfte, Knie und Sprunggelenk im Zeitbereich erkennbar oder verdeckt?',
  ansicht: 'Ist die Kamera seitlich zur Bewegung ausgerichtet?',
  seitentausch: 'Dreht sich die Person im Zeitbereich, oder springt nur die Seitenzuordnung?',
  modell_abgelehnt: 'Entspricht die Bewegung im Zeitbereich der Übung (Beginn, Ausführung), oder ist die Ablehnung berechtigt?',
  zyklus_nicht_geschlossen: 'Endet die Bewegung im Zeitbereich in der Ausgangsposition?',
  zusatzzyklen: 'Gibt es im Zeitbereich eine zweite (Teil-)Bewegung oder nur Nachschwingen?',
  winkelabweichung: 'Welche Gelenkstellung zeigt das Bild an den markierten Stellen (grob in Grad)?',
  ki_widerspruch: 'Wie viele vollständige Wiederholungen sind zu sehen? (Blinde visuelle Prüfung widerspricht der Referenz.)',
}
const PRODUKTIV_OFFEN = new Set(['trackingverlust', 'sichtbarkeit_niedrig', 'ansicht', 'seitentausch'])

export function offen(f) {
  const h = f.ursachen[0]
  if (h.id === 'unklar' || h.sicher === 'niedrig') return 'keine Regel greift sicher'
  if (f.produktiv && PRODUKTIV_OFFEN.has(h.id)) return `Auswertbarkeit des Videos fraglich (${h.id})`
  if (h.sicher !== 'hoch') return `Ursache nur mit Sicherheit «${h.sicher}» (${h.id})`
  return null
}

export function prioritaet(x) {
  return (x.produktiv ? 4 : 0) + (x.grundArt === 'ki_widerspruch' ? 3 : 0) + (x.ursache === 'unklar' ? 2 : 0) + (x.ursache && PRODUKTIV_OFFEN.has(x.ursache) ? 1 : 0)
}

export function erstelle() {
  const fa = path.join(VIDEO_AUS, 'fehleranalyse')
  const letzte = existsSync(fa) ? readdirSync(fa).sort().at(-1) : null
  const lauf = letzte ? leseJson(path.join(fa, letzte, 'fehler.json')) : null
  const faelle = []
  let aufgeloest = 0
  for (const f of lauf?.faelle ?? []) {
    const grund = offen(f)
    if (!grund) { aufgeloest++; continue }
    const u = f.ursachen[0].id
    faelle.push({ video: f.video, verfahren: f.verfahren, regel: f.regel, produktiv: f.produktiv, zeitraum: f.zeitraum, ursache: u, grundArt: 'fehleranalyse', grund: `${grund}; ${f.regel}: erwartet ${f.erwartet}, erkannt ${f.erkannt}`, frage: FRAGEN[u] ?? FRAGEN.unklar, bilder: f.dateien })
  }
  const vg = path.join(BLIND, '_vergleiche')
  for (const d of existsSync(vg) ? readdirSync(vg) : []) {
    const v = leseJson(path.join(vg, d))
    if (!v?.widerspruch?.length) continue
    const ref = v.widerspruch.some((w) => w.includes('Referenz'))
    if (!ref) continue
    const t = v.nachextraktion?.[0]
    faelle.push({ video: v.video, verfahren: 'blind_ki_visuell', regel: v.kydon?.regel ?? null, produktiv: true, zeitraum: t ? { von: t.vonT, bis: t.bisT } : null, ursache: null, grundArt: 'ki_widerspruch', grund: v.widerspruch.join('; '), frage: FRAGEN.ki_widerspruch, bilder: [path.join(BLIND, v.kennung)] })
  }
  for (const x of faelle) x.prioritaet = prioritaet(x)
  faelle.sort((a, b) => b.prioritaet - a.prioritaet || a.video.localeCompare(b.video))
  faelle.forEach((x, i) => { x.nr = i + 1 })
  const aus = { format: 'kydon.r13v.pruefliste.v1', erstellt: new Date().toISOString(), quelle: letzte ? `fehleranalyse/${letzte}` : null, abweichungen: lauf?.faelle?.length ?? 0, automatischAufgeloest: aufgeloest, offen: faelle.length, faelle }
  schreibeJson(path.join(VIDEO_AUS, 'pruefliste.json'), aus)
  return aus
}

export function markdown(p) {
  const z = ['# R13 – Prüfliste für die menschliche Sichtprüfung', '']
  z.push(`Stand: ${p.erstellt.slice(0, 16).replace('T', ' ')} UTC. Erzeugt von \`tools/motion-validation/fehleranalyse/pruefliste.mjs\` aus ${p.quelle ?? '–'}.`)
  z.push('Nur Fälle, die die automatischen Verfahren nicht auflösen. Kennung = erste 16 Zeichen der SHA-256 der Videodatei;')
  z.push('Bildpfade stehen nur in der lokalen Liste `/home/user/kydon-daten/_video/pruefliste.json`.', '')
  z.push(`- Abweichungen insgesamt: ${p.abweichungen}`, `- automatisch erklärt (feste Regel, Sicherheit hoch, kein Widerspruch): ${p.automatischAufgeloest}`, `- offen für Menschen: ${p.offen}`, '')
  z.push('Automatisch erklärt heißt nicht menschlich geprüft: diese Fälle tragen weiter die Herkunft `auto_einzelmodell`.', '')
  if (!p.faelle.length) z.push('_Derzeit keine offenen Fälle._', '')
  else {
    z.push('| Nr | Prio | Video | Regel | Zeitbereich (s) | Frage | Grund |', '|---|---|---|---|---|---|---|')
    for (const f of p.faelle) z.push(`| ${f.nr} | ${f.prioritaet} | ${f.video} | ${f.regel ?? '–'}${f.produktiv ? ' (produktiv)' : ''} | ${f.zeitraum ? `${f.zeitraum.von}–${f.zeitraum.bis}` : '–'} | ${f.frage} | ${f.grund} |`)
  }
  z.push('', '## Regeln', '', '- Offen: Hauptursache «unklar» oder nicht sicher; bei der produktiven Regel Trackingverlust, Sichtbarkeit, Ansicht oder Seitentausch; Widerspruch einer blinden visuellen Prüfung zur Referenz.', '- Priorität: produktive Regel +4, KI-Widerspruch +3, «unklar» +2, Auswertbarkeit fraglich +1.', '- Blinde visuelle Prüfungen sind für MyDeadlift gesperrt (`kiBildpruefung: ungeklaert`); diese Quelle ist daher derzeit leer.', '')
  return z.join('\n')
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const p = erstelle()
  if (process.argv.includes('--bericht')) {
    const ziel = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../docs/r13/pruefliste-mensch.md')
    writeFileSync(ziel, markdown(p))
    console.log('Bericht →', ziel)
  }
  console.log(JSON.stringify({ abweichungen: p.abweichungen, aufgeloest: p.automatischAufgeloest, offen: p.offen }, null, 1))
}
