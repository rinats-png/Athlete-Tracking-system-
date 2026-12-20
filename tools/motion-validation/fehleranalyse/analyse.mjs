#!/usr/bin/env node
/**
 * Fehleranalyse (R13 Nachtrag Punkt 9): je Abweichung zwischen Referenz und
 * einem Zählverfahren
 *   Zeitraum → Bilder davor/während/danach → Punkte und Winkel gegenübergestellt
 *   → Zustände des produktiven Zählers → Ursachenvorschlag nach festen Regeln
 * und eine automatische Gruppierung der Ursachen.
 *
 * Quellen der Abweichungen:
 *  - eingebaut: produktiver KYDON-Lauf (_ergebnisse/<datensatz>/<sha>.json)
 *    gegen die Originalannotation (_annotationen/…/<id16>.original.json);
 *    Regel deadlift = produktiv (App-Wahl), hip_hinge = Vergleichsregel
 *  - extern (R13-P, R13-X2): --abweichungen datei.json im Format
 *    [{ "video": "<sha256|id16>", "verfahren": "…", "regel": "…", "erwartet": 1,
 *       "erkannt": 2, "zeitraum": { "von": 0.5, "bis": 2.1 }? }]
 *
 * Ausgaben:
 *  - lokal  /home/user/kydon-daten/_video/fehleranalyse/<datum>/  (Bögen, fehler.json)
 *  - Repo   docs/r13/fehleranalyse.md (nur aggregiert, ohne Bilder, ohne Dateinamen)
 *
 *   node tools/motion-validation/fehleranalyse/analyse.mjs [--abweichungen datei.json] [--ohne-bilder] [--bericht]
 *
 * Die Ursachen sind VORSCHLÄGE nach festen Regeln, keine Diagnose: jede trägt
 * die gemessenen Werte, auf denen sie beruht.
 */
import path from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { ANNOTATIONEN, ergebnis, findeEintrag, freigegeben, leseJson, r2, schreibeJson, VIDEO_AUS, zeichne } from '../video/lib.mjs'
import { abschnitte, bewegungssignal, extrema, meta } from '../video/meta.mjs'
import { boegen, csvWinkel, kachelFuer, kydonSicht, videoName } from '../video/werkzeuge.mjs'

/** Regeln, deren Ergebnis die App zeigt (produktiv) bzw. nur zum Vergleich läuft. */
export const PRODUKTIV = new Set(['deadlift'])
/** Mindestumfang des Zählwinkels je Regel (Grad), wie in R13-P (cameraExercises minAmplitudeDeg) verwendet. */
export const MINDESTUMFANG = { deadlift: 35, hip_hinge: 35 }
/** Regeln, die laut Regelbeschreibung im Stand beginnen (Hüfte gestreckt). */
export const START_IM_STAND = new Set(['hip_hinge'])

const median = (xs) => { const s = xs.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null }

/** Abweichungen aus dem produktiven Lauf gegen die Originalannotation. */
export function eingebauteAbweichungen(datensatz = 'mydeadlift') {
  const aus = []
  for (const e of freigegeben(datensatz)) {
    const d = ergebnis(e)
    if (!d?.ergebnis) continue
    const anno = leseJson(path.join(ANNOTATIONEN, datensatz, `${e.sha256.slice(0, 16)}.original.json`))
    const erwartet = anno?.wiederholungen?.vollstaendig ?? e.referenz?.wiederholungen
    if (erwartet == null) continue
    for (const r of d.ergebnis.auswertung.regeln) {
      const n = r.summary.reps.length
      if (n !== erwartet) aus.push({ video: e.sha256, verfahren: 'kydon_produktiv', regel: r.regel, erwartet, erkannt: n, referenzHerkunft: anno ? `annotation:${anno.herkunft.art}` : 'manifest' })
    }
  }
  return aus
}

/**
 * Ursachenvorschläge nach festen Regeln. Jede Regel liefert Kennung, Text,
 * Belegwerte und Sicherheit; Hauptursache ist die sicherste, bei Gleichstand die erste in fester Reihenfolge.
 */
export function ursachen(f) {
  const u = []
  const add = (id, text, belege, sicher = 'mittel') => u.push({ id, text, belege, sicher })
  if (f.anteilOhneKydon > 0.5) add('kein_ergebnis', 'Für die meisten Bilder kein Ergebnis der Erkennung', { anteil: f.anteilOhneKydon }, 'hoch')
  if (f.anteilFehlend > 0.2) add('trackingverlust', 'Punkte der Regel fehlen in mehr als 20 % der Bilder', { anteil: f.anteilFehlend }, 'hoch')
  if (f.sichtMedian != null && f.sichtMedian < 0.5) add('sichtbarkeit_niedrig', 'Median-Sichtbarkeit der Punkte unter 0,5', { median: f.sichtMedian })
  if (f.anteilAnsichtFalsch > 0.3) add('ansicht', 'Ansicht passt in mehr als 30 % der Bilder nicht zur Regel', { anteil: f.anteilAnsichtFalsch })
  if (f.seitenwechsel > 0) add('seitentausch', 'Gemessene Körperseite wechselt im Zeitraum', { wechsel: f.seitenwechsel })
  if (f.verworfen.length) {
    // Knapp verfehlte Anforderung (|Wert − Grenze| ≤ 0,05 bzw. ≤ 5 %): Grenzwertfall, nicht Bewegungsfehler.
    const knapp = f.anforderungen.filter((a) => !a.met && a.value != null && a.bound != null && Math.abs(a.value - a.bound) <= Math.max(0.05, 0.05 * Math.abs(a.bound)))
    if (knapp.length) add('modell_grenzwert', 'Zyklus erkannt, Anforderung des Bewegungsmodells knapp verfehlt', { anforderungen: knapp.map((a) => `${a.id}: ${a.signal}(${a.take}) ${a.value} ${a.op} ${a.bound}`) }, 'hoch')
    else add('modell_abgelehnt', 'Zyklus erkannt, aber vom Bewegungsmodell nicht gezählt', { verworfen: f.verworfen, anforderungen: f.anforderungen.filter((a) => !a.met).map((a) => `${a.id}: ${a.signal}(${a.take}) ${a.value} ${a.op} ${a.bound}`) })
  }
  if (f.erkannt < f.erwartet && f.umfang != null && f.umfang < (MINDESTUMFANG[f.regel] ?? 35)) add('umfang_zu_klein', 'Umfang des Zählwinkels unter dem Mindestumfang der Regel', { umfang: f.umfang, mindest: MINDESTUMFANG[f.regel] ?? 35 }, 'hoch')
  if (f.erkannt < f.erwartet && START_IM_STAND.has(f.regel) && f.startWinkel != null && f.maxWinkel != null && f.maxWinkel - f.startWinkel > 45) add('startphase', 'Regel erwartet Beginn im Stand; das Video beginnt in gebeugter Position (Hüfte weit unter dem Maximum)', { startWinkel: f.startWinkel, maxWinkel: f.maxWinkel }, 'hoch')
  if (f.erkannt < f.erwartet && f.umkehrBestaetigt < 2) add('zyklus_nicht_geschlossen', 'Weniger als zwei bestätigte Umkehrpunkte im Zählwinkel', { umkehrBestaetigt: f.umkehrBestaetigt })
  if (f.erkannt > f.erwartet && f.umkehrBestaetigt > 2 * f.erwartet) add('zusatzzyklen', 'Mehr Umkehrpunkte als erwartete Wiederholungen (Nachschwingen, Hysterese)', { umkehrBestaetigt: f.umkehrBestaetigt })
  if (f.maeCsv != null && f.maeCsv > 15) add('winkelabweichung', 'Hüftwinkel weicht im Zeitraum im Mittel > 15° von den Datensatzwinkeln ab (beide MediaPipe – Hinweis, keine Referenz)', { mae: f.maeCsv })
  if (!u.length) add('unklar', 'Keine Regel trifft zu', {}, 'niedrig')
  // Hauptursache: die sicherste; bei gleicher Sicherheit gilt die feste Reihenfolge (stabile Sortierung).
  const rang = { hoch: 0, mittel: 1, niedrig: 2 }
  return u.sort((a, b) => rang[a.sicher] - rang[b.sicher])
}

/** Eine Abweichung untersuchen: Zeitraum, Bilder, Gegenüberstellung, Zustände, Ursachen. */
export function untersuche(ab, { bilder = true, ordner } = {}) {
  const e = findeEintrag(ab.video, ab.datensatz ?? 'mydeadlift')
  const m = meta(e.datei)
  const sicht = kydonSicht(e, m, ab.regel ?? 'deadlift')
  const n = m.bilder
  // Zeitraum: vorgegeben, sonst gezählte Wiederholungen (bei Doppelzählung) bzw. aktiver Abschnitt.
  let von
  let bis
  if (ab.zeitraum) { von = ab.zeitraum.von; bis = ab.zeitraum.bis } else if (sicht && ab.erkannt < ab.erwartet && sicht.verworfen.length) { von = Math.min(...sicht.verworfen.map((r) => r.startT)); bis = Math.max(...sicht.verworfen.map((r) => r.endT)) } else if (sicht && ab.erkannt > ab.erwartet && sicht.reps.length) { von = Math.min(...sicht.reps.map((r) => r.startT)); bis = Math.max(...sicht.reps.map((r) => r.endT)) } else {
    const a = abschnitte(bewegungssignal(e.datei, m).diff)
    von = a.length ? m.zeiten[a[0].von] : m.zeiten[0]
    bis = a.length ? m.zeiten[a.at(-1).bis] : m.zeiten[n - 1]
  }
  const iv = m.zeiten.findIndex((t) => t >= von - 1e-6)
  const ib = Math.max(iv, m.zeiten.findLastIndex((t) => t <= bis + 1e-6))
  const fenster = sicht ? sicht.proBild.slice(iv, ib + 1) : []
  const hueft = fenster.map((b) => b.hueft)
  const gueltig = hueft.filter((x) => x != null)
  const ext = extrema(sicht ? sicht.proBild.map((b) => b.hueft) : [], 20)
  const csv = csvWinkel(videoName(e))
  const csvMap = new Map((csv ?? []).map((z) => [z.bild - 1, z]))
  const diffs = fenster.map((b) => (b.hueft != null && csvMap.get(b.bild)?.huefte != null ? Math.abs(b.hueft - csvMap.get(b.bild).huefte) : null)).filter((x) => x != null)
  let seitenwechsel = 0
  fenster.forEach((b, i) => { if (i && b.seite != null && fenster[i - 1].seite != null && b.seite !== fenster[i - 1].seite) seitenwechsel++ })
  const erstes = sicht?.proBild.find((b) => b.hueft != null)
  const merkmale = {
    regel: ab.regel,
    erwartet: ab.erwartet,
    erkannt: ab.erkannt,
    anteilOhneKydon: fenster.length ? r2(fenster.filter((b) => !b.vorhanden).length / fenster.length) : 1,
    anteilFehlend: fenster.length ? r2(fenster.filter((b) => b.fehlend?.length).length / fenster.length) : null,
    anteilAnsichtFalsch: fenster.length ? r2(fenster.filter((b) => b.ansichtPasst === false).length / fenster.length) : null,
    sichtMedian: r2(median(fenster.map((b) => b.sichtbarkeit))),
    seitenwechsel,
    verworfen: (sicht?.verworfen ?? []).map((s) => `${s.assessment?.verdict}:${s.assessment?.reason}`),
    anforderungen: (sicht?.verworfen ?? []).flatMap((s) => s.assessment?.requirements ?? []),
    umfang: gueltig.length ? r2(Math.max(...gueltig) - Math.min(...gueltig)) : null,
    startWinkel: r2(erstes?.hueft),
    // Maximum über das ganze Video: «Start im Stand» bezieht sich auf den Bewegungsumfang insgesamt.
    maxWinkel: (() => { const alle = (sicht?.proBild ?? []).map((b) => b.hueft).filter((x) => x != null); return alle.length ? r2(Math.max(...alle)) : null })(),
    umkehrBestaetigt: ext.filter((x) => x.bestaetigt).length,
    maeCsv: diffs.length ? r2(diffs.reduce((s, x) => s + x, 0) / diffs.length) : null,
  }
  const u = ursachen(merkmale)
  // Bilder: 3 davor, 6 während, 3 danach – echte Bildindizes.
  const vor = [iv - 9, iv - 6, iv - 3].filter((j) => j >= 0)
  const nach = [ib + 3, ib + 6, ib + 9].filter((j) => j < n)
  const waehrend = [...new Set(Array.from({ length: 6 }, (_, k) => Math.round(iv + ((ib - iv) * k) / 5)))]
  const auswahl = [...vor.map((j) => ['davor', j]), ...waehrend.map((j) => ['während', j]), ...nach.map((j) => ['danach', j])]
  const gegenueber = auswahl.map(([lage, j]) => {
    const b = sicht?.proBild[j]
    const z = csvMap.get(j)
    return { lage, bild: j, t: m.zeiten[j], kydon: b ? { huefte: b.hueft, knie: b.knie, rumpf: b.rumpf, sicht: b.sichtbarkeit, seite: b.seite, ansicht: b.ansicht, fehlend: b.fehlend } : null, datensatz: z ? { huefte: z.huefte, knie: z.knie, ruecken: z.ruecken, herkunft: 'MediaPipe aus Datensatz' } : null, zustand: b?.zustand ?? null }
  })
  let dateien = []
  if (bilder && ordner) {
    const kenn = `${e.sha256.slice(0, 16)}-${ab.verfahren}-${ab.regel}`
    const k = (skelett) => auswahl.map(([lage, j]) => kachelFuer(m, j, { sicht, skelett, zusatzText: [lage], rahmen: lage === 'während' ? 'gelb' : null }))
    dateien = zeichne({ video: e.datei, ausgaben: [...boegen(path.join(ordner, `${kenn}-roh-{n}.jpg`), k(false)), ...(sicht ? boegen(path.join(ordner, `${kenn}-skelett-{n}.jpg`), k(true)) : [])] }).ausgaben.map((a) => a.datei)
  }
  return {
    video: e.sha256.slice(0, 16),
    verfahren: ab.verfahren,
    regel: ab.regel,
    produktiv: PRODUKTIV.has(ab.regel),
    erwartet: ab.erwartet,
    erkannt: ab.erkannt,
    art: ab.erkannt < ab.erwartet ? 'uebersehen' : 'doppelt',
    zeitraum: { von: r2(von), bis: r2(bis), bildVon: iv, bildBis: ib },
    zaehler: sicht ? { gezaehlt: sicht.reps.map((r) => ({ von: r.startT, umkehr: r.turnT, bis: r.endT })), ereignisse: sicht.ereignisse, verworfen: merkmale.verworfen, nachzaehlung: sicht.nachzaehlung } : null,
    merkmale,
    ursachen: u,
    hauptursache: u[0].id,
    gegenueber,
    dateien,
  }
}

/** Ursachen gruppieren: je Regel/Verfahren und Hauptursache, mit Beispielen. */
export function gruppiere(faelle) {
  const g = new Map()
  for (const f of faelle) {
    const k = `${f.verfahren}|${f.regel}|${f.art}|${f.hauptursache}`
    const x = g.get(k) ?? { verfahren: f.verfahren, regel: f.regel, produktiv: f.produktiv, art: f.art, ursache: f.hauptursache, anzahl: 0, videos: [], nebenursachen: {} }
    x.anzahl++
    x.videos.push(f.video)
    for (const u of f.ursachen.slice(1)) x.nebenursachen[u.id] = (x.nebenursachen[u.id] ?? 0) + 1
    g.set(k, x)
  }
  return [...g.values()].sort((a, b) => b.produktiv - a.produktiv || b.anzahl - a.anzahl)
}

export function bericht(lauf) {
  const z = []
  z.push('# R13 – Fehleranalyse (automatisch)', '')
  z.push(`Stand: ${lauf.erstellt.slice(0, 16).replace('T', ' ')} UTC. Erzeugt von \`tools/motion-validation/fehleranalyse/analyse.mjs\`.`)
  z.push('Nur aggregierte Angaben; Bilder und Bildbögen liegen lokal unter `/home/user/kydon-daten/_video/fehleranalyse/`.')
  z.push('Videokennung = erste 16 Zeichen der SHA-256 der Datei (keine Dateinamen, keine Personen).', '')
  z.push('Die Ursachen sind **Vorschläge nach festen Regeln** mit Belegwerten, keine Diagnose. Datensatzwinkel sind', 'MediaPipe aus dem Datensatz und keine Referenz. Referenz der Zählung: Originalannotation (Datensatzaufbau, 1 Wdh. je Video).', '')
  z.push('## Umfang', '')
  z.push(`- Videos mit Ergebnis des produktiven Laufs (Entwicklungsgruppe): ${lauf.videosMitErgebnis}`)
  z.push(`- Abweichungen: ${lauf.faelle.length} (produktive Regel: ${lauf.faelle.filter((f) => f.produktiv).length}, Vergleichsregeln: ${lauf.faelle.filter((f) => !f.produktiv).length})`)
  z.push(`- Testgruppe: gesperrt, nicht gelesen`, '')
  z.push('## Ursachengruppen', '')
  z.push('| Verfahren | Regel | produktiv | Art | Hauptursache | Anzahl | Nebenursachen |', '|---|---|---|---|---|---|---|')
  for (const g of lauf.gruppen) z.push(`| ${g.verfahren} | ${g.regel} | ${g.produktiv ? 'ja' : 'nein'} | ${g.art} | ${g.ursache} | ${g.anzahl} | ${Object.entries(g.nebenursachen).map(([k, v]) => `${k} ${v}`).join(', ') || '–'} |`)
  z.push('', '## Fälle', '')
  z.push('| Video | Regel | erwartet | erkannt | Zeitraum (s) | Hauptursache | Belege |', '|---|---|---|---|---|---|---|')
  for (const f of lauf.faelle) z.push(`| ${f.video} | ${f.regel} | ${f.erwartet} | ${f.erkannt} | ${f.zeitraum.von}–${f.zeitraum.bis} | ${f.hauptursache} | ${JSON.stringify(f.ursachen[0].belege).replace(/\|/g, '/')} |`)
  z.push('', '## Ursachenregeln (Hauptursache = sicherste, bei Gleichstand feste Reihenfolge)', '')
  z.push('kein_ergebnis (>50 % ohne Ergebnis) · trackingverlust (>20 % fehlende Regelpunkte) · sichtbarkeit_niedrig (Median < 0,5) ·', 'ansicht (>30 % unpassend) · seitentausch · modell_grenzwert (Anforderung um ≤ 0,05 bzw. ≤ 5 % verfehlt) · modell_abgelehnt · umfang_zu_klein (< Mindestumfang) · startphase (Regel erwartet', 'Stand, Start > 45° unter Maximum) · zyklus_nicht_geschlossen (< 2 bestätigte Umkehrpunkte) · zusatzzyklen · winkelabweichung', '(MAE > 15° zu Datensatzwinkeln) · unklar.', '')
  return z.join('\n')
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2)
  const ai = args.indexOf('--abweichungen')
  const extern = ai >= 0 ? JSON.parse(readFileSync(args[ai + 1], 'utf8')) : []
  const datum = new Date().toISOString().slice(0, 10)
  const ordner = path.join(VIDEO_AUS, 'fehleranalyse', datum)
  const abw = [...eingebauteAbweichungen(), ...extern]
  const faelle = []
  for (const a of abw) {
    try { faelle.push(untersuche(a, { bilder: !args.includes('--ohne-bilder'), ordner })) } catch (x) { console.error('übersprungen', String(a.video).slice(0, 16), String(x.message).slice(0, 200)) }
  }
  const lauf = { format: 'kydon.r13v.fehleranalyse.v1', erstellt: new Date().toISOString(), videosMitErgebnis: freigegeben('mydeadlift').filter((e) => ergebnis(e)).length, faelle, gruppen: gruppiere(faelle) }
  schreibeJson(path.join(ordner, 'fehler.json'), lauf)
  if (args.includes('--bericht')) {
    const ziel = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../docs/r13/fehleranalyse.md')
    writeFileSync(ziel, bericht(lauf))
    console.log('Bericht →', ziel)
  }
  console.log(JSON.stringify({ faelle: faelle.length, gruppen: lauf.gruppen.map((g) => `${g.regel}/${g.art}/${g.ursache}: ${g.anzahl}`) }, null, 1))
}
