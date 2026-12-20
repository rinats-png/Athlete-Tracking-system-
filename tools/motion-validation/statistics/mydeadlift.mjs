/**
 * Auswertung MyDeadlift (R13.5/R13.15): je Video Zählung gegen den
 * Datensatzaufbau (1 Wiederholung), Dauer, Umfang, Winkel, Erkennungsqualität,
 * Trackingverluste und Abweichung zu den mitgelieferten Winkeln.
 *
 * Die mitgelieferten Winkel stammen aus MediaPipe Pose (anderes Programm,
 * andere Einstellungen): Abweichungen sind ein VERGLEICH ZWEIER
 * KAMERAVERFAHREN, keine Validierung gegen eine unabhängige Referenz.
 * Die Ausführungskategorien (GB/PB/LLK) sind Datensatzlabels.
 *
 * Gelesen werden nur Videos der Entwicklungsgruppe (Manifest); die Testgruppe
 * ist gesperrt (lib/auswahl.mjs) und erscheint hier nur mit ihrer Anzahl.
 */
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { ERGEBNISSE, leseJson, MANIFESTE } from '../lib/gemeinsam.mjs'
import { waehle } from '../lib/auswahl.mjs'
import { Testsperre } from '../lib/testsperre.mjs'
import { csvIndex } from '../importers/mydeadlift.mjs'

const median = (xs) => {
  const s = xs.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b)
  if (!s.length) return null
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const quantil = (xs, q) => {
  const s = xs.filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b)
  if (!s.length) return null
  const i = (s.length - 1) * q
  const lo = Math.floor(i)
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo)
}
const mittel = (xs) => {
  const s = xs.filter((x) => x != null && Number.isFinite(x))
  return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null
}
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10)

/** Gründe, warum ein Video nicht genau 1 Wiederholung ergab — nach Ursache und Codestelle. */
export function ursache(v, regel) {
  const n = regel.summary.reps.length
  if (n === 1) return null
  const b = regel.bilder
  const mitWinkel = b.filter((x) => x.hueft != null).length
  if (v.ergebnis.meta.verarbeitet === 0 || mitWinkel / Math.max(1, b.length) < 0.5) return { art: 'trackingverlust', fehlerart: 'Posenerkennung', stelle: 'src/lib/pose.ts (Erkennung) / repCounter.missingPoints', text: 'Zählwinkel in weniger als der Hälfte der Bilder messbar' }
  if (n > 1) return { art: 'doppelt', fehlerart: 'Wiederholungszählung', stelle: 'src/domain/repCounter.ts stepReps (Umkehr/Hysterese)', text: `${n} Wiederholungen gezählt` }
  const sk = regel.summary.skipped
  if (sk.length) {
    const g = sk.map((s) => `${s.assessment.verdict}:${s.assessment.reason}`).join(',')
    return { art: 'modellAbgelehnt', fehlerart: 'Bewegungsregel', stelle: 'src/domain/motionModels (Bewertung des Zyklus)', text: `Zyklus erkannt, nicht gezählt (${g})` }
  }
  const h = b.map((x) => x.hueft).filter((x) => x != null)
  const umfang = h.length ? Math.max(...h) - Math.min(...h) : 0
  if (umfang < 35) return { art: 'umfangZuKlein', fehlerart: 'Wiederholungszählung', stelle: 'src/data/cameraExercises.ts minAmplitudeDeg / repCounter.stepReps', text: `Hüftwinkel-Umfang ${r1(umfang)}° < 35°` }
  return { art: 'zyklusNichtGeschlossen', fehlerart: 'Bewegungsregel', stelle: 'src/domain/repCounter.ts stepReps (Richtung/firstPhase der Regel)', text: `Umfang ${r1(umfang)}°, aber kein vollständiger Zyklus in der Richtung der Regel` }
}

export function auswerten({ endtest = false } = {}) {
  const manifest = leseJson(path.join(MANIFESTE, 'mydeadlift.json'))
  if (!manifest) throw new Error('Manifest mydeadlift fehlt')
  const { auswahl, gesperrt } = waehle(manifest, { endtest })
  // Gemischte Tabelle: nur mit Freigabe lesbar (lib/aufteilung.json); sonst bricht die Auswertung ab.
  if (manifest.csv) new Testsperre({ werkzeug: 'statistik-mydeadlift', endtest }).freigeben('B-mydeadlift', `raw/${manifest.csv}`, { grund: 'Auswertung' })
  const csv = manifest.csv ? csvIndex(readFileSync(path.join(manifest.wurzel, manifest.csv), 'utf8')).idx : new Map()
  const videos = []
  for (const e of auswahl) {
    const v = leseJson(path.join(ERGEBNISSE, 'mydeadlift', `${e.sha256}.json`))
    if (!v) continue
    const name = path.basename(e.rel).replace(/\.[^.]+$/, '')
    const ref = csv.get(name)
    const bilder = v.ergebnis.bilder
    const regeln = {}
    for (const r of v.ergebnis.auswertung.regeln) {
      const reps = r.summary.reps
      const fehlend = r.bilder.filter((x) => x.fehlend.length > 0).length
      // Trackingverlust: Folgen von Bildern ohne Person oder ohne Punkte der Regel.
      let verluste = 0
      let inVerlust = false
      for (const x of r.bilder) {
        const weg = x.fehlend.length > 0
        if (weg && !inVerlust) verluste++
        inVerlust = weg
      }
      // Abweichung zu den mitgelieferten Winkeln, Bild für Bild (Bildnummer 1-basiert = Bildindex + 1).
      const diff = { knie: [], huefte: [], rumpf: [] }
      if (ref && ref.gruppe === 'entwicklung') {
        const proBild = new Map(ref.zeilen.map((z) => [Number(z.bild), z]))
        r.bilder.forEach((x, i) => {
          const z = proBild.get(i + 1)
          if (!z) return
          if (x.knie != null && Number.isFinite(z.knie)) diff.knie.push(x.knie - z.knie)
          if (x.hueft != null && Number.isFinite(z.huefte)) diff.huefte.push(x.hueft - z.huefte)
          // KYDON «trunk» = Neigung gegen die Waagerechte (90 = senkrecht); Datensatz = Rücken gegen die Senkrechte → 90 − trunk.
          if (x.rumpf != null && Number.isFinite(z.ruecken)) diff.rumpf.push(90 - x.rumpf - z.ruecken)
        })
      }
      const zusammen = (d) => ({ n: d.length, bias: r1(mittel(d)), mae: r1(mittel(d.map(Math.abs))), p95: r1(quantil(d.map(Math.abs), 0.95)) })
      const hs = r.bilder.map((x) => x.hueft).filter((x) => x != null)
      const ks = r.bilder.map((x) => x.knie).filter((x) => x != null)
      const ts = r.bilder.map((x) => x.rumpf).filter((x) => x != null)
      regeln[r.regel] = {
        gezaehlt: reps.length,
        nachzaehlung: r.nachzaehlung,
        verworfen: r.summary.skipped.map((s) => ({ urteil: s.assessment.verdict, grund: s.assessment.reason, umfang: r1(s.romDeg) })),
        wdh: reps.map((x) => ({ umfang: r1(x.romDeg), oben: r1(x.topDeg), unten: r1(x.bottomDeg), dauer: r1(x.endT - x.startT), konz: r1(x.concentricS), exz: r1(x.eccentricS), zeitBelastbar: x.timed, modell: x.assessment?.verdict ?? null })),
        huefte: { min: r1(Math.min(...hs)), max: r1(Math.max(...hs)) },
        knie: { min: r1(Math.min(...ks)), max: r1(Math.max(...ks)) },
        rumpf: { min: r1(Math.min(...ts)), max: r1(Math.max(...ts)) },
        bilderOhneRegelpunkte: fehlend,
        trackingverluste: verluste,
        ansicht: Object.fromEntries(['side', 'front', 'unclear'].map((a) => [a, r.bilder.filter((x) => x.ansicht === a).length])),
        aufstellhilfeFrei: r.aufstellhilfeFrei,
        merkmale: r.merkmale.length,
        merkmalFehler: r.merkmalFehler,
        abweichungCsv: { knie: zusammen(diff.knie), huefte: zusammen(diff.huefte), rumpf: zusammen(diff.rumpf) },
        ursache: ursache(v, r),
      }
    }
    const sicht = bilder.filter((b) => b.raw).map((b) => mittel(b.raw.map((p) => p[3])))
    videos.push({
      id: e.id,
      person: e.person,
      kategorie: e.labels.kategorie,
      bilder: v.ergebnis.meta.bilder,
      dauer: v.ergebnis.meta.dauer,
      aufloesung: `${v.ergebnis.meta.breite}×${v.ergebnis.meta.hoehe}`,
      ohnePerson: v.ergebnis.meta.ohnePerson,
      sichtbarkeitMedian: r1(median(sicht) * 100) / 100,
      msJeBild: r1(mittel(v.ergebnis.leistung.procMs)),
      gesamtS: r1(v.ergebnis.leistung.gesamtMs / 1000),
      msJeBildGesamt: r1(v.ergebnis.leistung.gesamtMs / Math.max(1, v.ergebnis.meta.bilder)),
      ladeMs: r1(v.ergebnis.leistung.ladeMs),
      speicherMb: v.ergebnis.leistung.speicherMb,
      procP95: r1(quantil(v.ergebnis.leistung.procMs, 0.95)),
      zeitabweichungMax: v.ergebnis.meta.zeitabweichungMax,
      csvBilder: ref?.zeilen.length ?? null,
      fehler: v.ergebnis.fehler,
      regeln,
    })
  }
  return { manifest, auswahl: auswahl.length, gesperrt, videos }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = auswerten()
  console.log(`ausgewertet ${a.videos.length}/${a.auswahl} (gesperrt ${a.gesperrt})`)
  for (const v of a.videos) console.log(v.id, v.person, v.kategorie, v.bilder, v.dauer, v.aufloesung, 'ohneP', v.ohnePerson, 'ms', v.msJeBild, JSON.stringify(Object.fromEntries(Object.entries(v.regeln).map(([k, r]) => [k, { n: r.gezaehlt, u: r.ursache?.art, h: r.huefte, abw: r.abweichungCsv.huefte, verw: r.verworfen }]))))
}
