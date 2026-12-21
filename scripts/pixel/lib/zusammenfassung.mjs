#!/usr/bin/env node
// Automatische Zusammenfassung einer Pixel-Messung (R13.22-P) als Markdown.
//
// Liest pixel-messung.json aus einem Ergebnisordner und schreibt zusammenfassung.md in denselben Ordner.
// Rein lesend bis auf diese eine Datei: keine Netzverbindung, kein Gerät, keine Auswertung neu berechnet.
// Die Ziele und ihre Begründungen kommen unverändert aus bericht.mjs (bewerteZiele).
//
//   node scripts/pixel/lib/zusammenfassung.mjs <Ergebnisordner>
//   (aufgerufen von scripts/pixel/start.sh zusammenfassung)

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Markdown aus dem Bericht-Objekt (pixel-messung.json). Rein: liest nur, schreibt nichts. */
export function zusammenfassungAus(b) {
  const L = []
  const g = b.geraet ?? {}
  const ziele = b.ziele ?? []
  const abschnitte = Object.entries(b.abschnitte ?? {})
  const schritte = b.abschnitte?.bewegung?.schritte ?? []

  L.push(`# Zusammenfassung: ${b.titel ?? 'Pixel-Messung'}`, '')
  L.push(`**${b.kennzeichnung ?? '–'}.** ${b.hinweis ?? ''}`, '')

  L.push('## Lauf', '')
  L.push(`- Kennung: \`${b.id ?? '?'}\` · Zustand: ${b.zustand ?? 'unbekannt'}`)
  L.push(`- Zeit: ${b.gestartet ?? '?'} bis ${b.beendet ?? 'offen'}`)
  L.push(`- Gerät: ${g.modell ?? 'unbekannt'} · Android ${g.android ?? '?'} · Chrome ${g.chrome ?? '?'} · GPU ${g.gpu ?? '?'}`)
  L.push(`- App: ${b.build?.app_version ?? '?'} · Commit ${b.build?.git ?? '?'}${b.build?.git_unsauber ? ' (mit lokalen Änderungen)' : ''}`, '')

  L.push('## Entwicklungsziele', '', '| Ziel | Wert | Status | Begründung |', '|---|---|---|---|')
  for (const z of ziele) {
    const wert = z.wert == null ? '–' : `${z.wert} ${z.einheit ?? ''}`.trim()
    L.push(`| ${z.text} | ${wert} | **${z.status}** | ${(z.grund ?? '').replaceAll('|', '/')} |`)
  }

  L.push('', '## Abschnitte', '', '| Abschnitt | Stand | Anmerkung |', '|---|---|---|')
  for (const [name, a] of abschnitte) L.push(`| ${name} | ${a.status ?? '?'} | ${(a.anmerkung ?? '').replaceAll('|', '/')} |`)

  if (schritte.length) {
    L.push('', '## Bewegung vor der Kamera', '', '| Übung | tatsächlich | erkannt | Abweichung | Referenz |', '|---|---|---|---|---|')
    for (const s of schritte) {
      const abw = s.tatsaechlich != null && s.erkannt != null ? s.erkannt - s.tatsaechlich : '–'
      L.push(`| ${s.name ?? s.id} | ${s.tatsaechlich ?? '–'} | ${s.erkannt ?? '–'} | ${abw} | ${s.referenzQuelle ?? '–'} |`)
    }
  }

  // Offene Punkte: alles, was diese Messung nicht beantwortet, steht hier – ohne Beschönigung.
  const offen = []
  if (b.quelle !== 'geraet') offen.push('Simulation, kein Gerät: keine Aussage über das Pixel 10 Pro XL.')
  for (const z of ziele) {
    if (z.status === 'nicht gemessen') offen.push(`${z.text}: nicht gemessen – ${z.grund ?? 'ohne Begründung'}`)
    else if (z.status === 'nicht erreicht') offen.push(`${z.text}: nicht erreicht – ${z.grund ?? ''}`)
  }
  const fehlgeschlagen = abschnitte.filter(([, a]) => a.status === 'fehlgeschlagen').map(([n]) => n)
  if (fehlgeschlagen.length) offen.push(`Abschnitte fehlgeschlagen: ${fehlgeschlagen.join(', ')} (Wiederholung einzeln möglich).`)
  if (b.zustand && b.zustand !== 'vollstaendig') offen.push(`Lauf nicht vollständig (Zustand: ${b.zustand}).`)
  const ohneBestaetigung = schritte.filter((s) => /Vorgabe/.test(s.referenzQuelle ?? '')).length
  if (ohneBestaetigung) offen.push(`${ohneBestaetigung} Übung(en) ohne bestätigte Wiederholungszahl (Vorgabe, im Bericht als «nicht bestätigt»).`)
  const handlungen = b.handlungen ?? []

  L.push('', '## Offene Punkte', '')
  if (offen.length) for (const o of offen) L.push(`- ${o}`)
  else L.push('- Keine offenen Punkte in diesem Lauf.')

  L.push('', '## Aufgaben an den Betreiber', '', `Anzahl: ${handlungen.length}`)
  for (const h of handlungen) L.push(`- ${h.nr}. ${h.zeit} – ${h.text}`)

  L.push('', '## Nächster Schritt', '')
  if (b.quelle === 'geraet' && b.zustand === 'vollstaendig') {
    L.push('- Den ganzen Ergebnisordner zurückgeben (Anleitung Schritt 7), mit einer Notiz: Raumtemperatur, Besonderheiten.')
  } else {
    L.push('- Lauf wiederholen oder den betroffenen Abschnitt einzeln wiederholen (Anleitung Schritt 6).')
  }
  L.push('- Dashboard: `KYDON_BERICHTE=<Ergebnisordner>:docs/r13 node tools/motion-validation/dashboard/serve.mjs`', '')
  return L.join('\n')
}

// Aufruf von der Kommandozeile
const istHauptprogramm = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (istHauptprogramm) {
  const ordner = process.argv[2]
  if (!ordner) {
    console.error('✘ Aufruf: node scripts/pixel/lib/zusammenfassung.mjs <Ergebnisordner>')
    process.exit(2)
  }
  const datei = path.join(ordner, 'pixel-messung.json')
  if (!existsSync(datei)) {
    console.error(`✘ Keine pixel-messung.json in ${ordner}`)
    process.exit(3)
  }
  const b = JSON.parse(readFileSync(datei, 'utf8'))
  writeFileSync(path.join(ordner, 'zusammenfassung.md'), zusammenfassungAus(b))
}
