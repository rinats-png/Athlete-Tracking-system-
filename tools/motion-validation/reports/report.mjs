#!/usr/bin/env node
/**
 * motion:report — aggregierte, anonymisierte Ergebnisse ins Repository.
 *
 *   npm run motion:report [-- --datensatz mydeadlift]
 *
 * Schreibt docs/r13/mydeadlift-ergebnisse.json (nur Zusammenfassungen:
 * Anzahlen je Gruppe, Kategorie und anonymer Person P1…Pn; keine
 * Dateinamen, keine Punktfolgen, keine Bild-für-Bild-Werte) und gibt die
 * Kennzahlen für docs/r13/bewegungserkennung.md aus.
 */
import path from 'node:path'
import { argumente, ERGEBNISSE, schreibeJson, WURZEL } from '../lib/gemeinsam.mjs'
import { auswerten } from '../statistics/mydeadlift.mjs'

const arg = argumente()
const ds = arg.datensatz ?? process.env.KYDON_DATENSATZ ?? 'mydeadlift'
if (ds !== 'mydeadlift') throw new Error(`Bericht für ${ds} noch nicht vorhanden`)

const a = auswerten()
const median = (xs) => {
  const s = xs.filter((x) => x != null && Number.isFinite(x)).sort((p, q) => p - q)
  if (!s.length) return null
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10)
const quantil = (xs, q) => {
  const s = xs.filter((x) => x != null && Number.isFinite(x)).sort((p, r) => p - r)
  if (!s.length) return null
  const i = (s.length - 1) * q
  const lo = Math.floor(i)
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo)
}
// Anonyme Personenkennung (Reihenfolge der ersten Nennung).
const anon = new Map()
for (const v of a.videos) if (!anon.has(v.person)) anon.set(v.person, `P${anon.size + 1}`)

const regelIds = [...new Set(a.videos.flatMap((v) => Object.keys(v.regeln)))]
const verteilung = (vs, r) => {
  const n = { 0: 0, 1: 0, mehr: 0 }
  for (const v of vs) {
    const g = v.regeln[r]?.gezaehlt ?? 0
    n[g === 0 ? 0 : g === 1 ? 1 : 'mehr']++
  }
  return { n: vs.length, null: n[0], eins: n[1], mehr: n.mehr, exaktQuote: vs.length ? r1((100 * n[1]) / vs.length) : null }
}
const gruppiert = (schluessel) => {
  const g = {}
  for (const v of a.videos) (g[schluessel(v)] ??= []).push(v)
  return g
}
const regeln = {}
for (const r of regelIds) {
  const reps = a.videos.flatMap((v) => v.regeln[r]?.wdh ?? [])
  const ursachen = {}
  for (const v of a.videos) {
    const u = v.regeln[r]?.ursache
    if (!u) continue
    ursachen[u.art] ??= { anzahl: 0, fehlerart: u.fehlerart, stelle: u.stelle, beispiele: [] }
    ursachen[u.art].anzahl++
    if (ursachen[u.art].beispiele.length < 3) ursachen[u.art].beispiele.push(u.text)
  }
  const abw = (k) => {
    const vs = a.videos.map((v) => v.regeln[r]?.abweichungCsv?.[k]).filter((x) => x?.n)
    return { videos: vs.length, bilder: vs.reduce((s, x) => s + x.n, 0), biasMedian: r1(median(vs.map((x) => x.bias))), maeMedian: r1(median(vs.map((x) => x.mae))), maeP95: r1(quantil(vs.map((x) => x.mae), 0.95)) }
  }
  regeln[r] = {
    gesamt: verteilung(a.videos, r),
    jeKategorie: Object.fromEntries(Object.entries(gruppiert((v) => v.kategorie)).map(([k, vs]) => [k, verteilung(vs, r)])),
    jePerson: Object.fromEntries(Object.entries(gruppiert((v) => anon.get(v.person))).map(([k, vs]) => [k, verteilung(vs, r)])),
    wiederholungen: {
      n: reps.length,
      umfangMedian: r1(median(reps.map((x) => x.umfang))),
      umfangP5P95: [r1(quantil(reps.map((x) => x.umfang), 0.05)), r1(quantil(reps.map((x) => x.umfang), 0.95))],
      dauerMedian: r1(median(reps.map((x) => x.dauer))),
      konzentrischMedian: r1(median(reps.map((x) => x.konz))),
      exzentrischMedian: r1(median(reps.map((x) => x.exz))),
      zeitBelastbar: reps.filter((x) => x.zeitBelastbar).length,
    },
    huefteMinMedian: r1(median(a.videos.map((v) => v.regeln[r]?.huefte.min))),
    huefteMaxMedian: r1(median(a.videos.map((v) => v.regeln[r]?.huefte.max))),
    knieMinMedian: r1(median(a.videos.map((v) => v.regeln[r]?.knie.min))),
    rumpfMinMedian: r1(median(a.videos.map((v) => v.regeln[r]?.rumpf.min))),
    verworfeneZyklen: a.videos.reduce((s, v) => s + (v.regeln[r]?.verworfen.length ?? 0), 0),
    verworfenGruende: a.videos.flatMap((v) => v.regeln[r]?.verworfen ?? []).reduce((o, x) => ((o[`${x.urteil}:${x.grund}`] = (o[`${x.urteil}:${x.grund}`] ?? 0) + 1), o), {}),
    aufstellhilfeFreiVideos: a.videos.filter((v) => v.regeln[r]?.aufstellhilfeFrei != null).length,
    ansichtBilder: a.videos.reduce((o, v) => {
      for (const [k, n] of Object.entries(v.regeln[r]?.ansicht ?? {})) o[k] = (o[k] ?? 0) + n
      return o
    }, {}),
    fehlerarten: {
      hinweis: 'Getrennt nach Fehlerart (Betreiberentscheidung API-Recherche). Winkelberechnung ohne unabhängige Referenz nicht als Fehler bewertbar (nur Vergleich mit den MediaPipe-Winkeln des Datensatzes).',
      Posenerkennung: { videosMitTrackingverlust: a.videos.filter((v) => (v.regeln[r]?.trackingverluste ?? 0) > 0).length, bilderOhneRegelpunkte: a.videos.reduce((s, v) => s + (v.regeln[r]?.bilderOhneRegelpunkte ?? 0), 0), bilderOhnePerson: a.videos.reduce((s, v) => s + v.ohnePerson, 0), zaehlfehlerDadurch: a.videos.filter((v) => v.regeln[r]?.ursache?.fehlerart === 'Posenerkennung').length },
      Bewegungsregel: { zaehlfehler: a.videos.filter((v) => v.regeln[r]?.ursache?.fehlerart === 'Bewegungsregel').length },
      Wiederholungszaehlung: { zaehlfehler: a.videos.filter((v) => v.regeln[r]?.ursache?.fehlerart === 'Wiederholungszählung').length },
      Winkelberechnung: { bewertbar: false },
      zeitlicheAuswertung: { wiederholungenOhneBelastbareZeit: reps.filter((x) => !x.zeitBelastbar).length, wiederholungen: reps.length, zeitstempelAbweichungMaxS: Math.max(0, ...a.videos.map((v) => v.zeitabweichungMax ?? 0)) },
      Perspektiverkennung: { videosMehrheitNichtSeitlich: a.videos.filter((v) => { const an = v.regeln[r]?.ansicht ?? {}; return (an.side ?? 0) < (an.front ?? 0) + (an.unclear ?? 0) }).length },
    },
    abweichungZuMitgeliefertenWinkeln: { hinweis: 'Mitgelieferte Winkel stammen aus MediaPipe: Vergleich zweier Kameraverfahren, KEINE unabhängige Referenz. KYDON-Rumpf als 90° − Neigung gegen die Waagerechte.', huefte: abw('huefte'), knie: abw('knie'), rumpf: abw('rumpf') },
    ursachen,
  }
}
const alle = a.videos
const bilderGesamt = alle.reduce((s, v) => s + v.bilder, 0)
const ergebnis = {
  format: 'kydon.r13.mydeadlift.v1',
  art: 'mydeadlift-zusammenfassung',
  stufe: '4 – real, Entwicklungsdaten (nicht Endtest, keine unabhängige Referenz)',
  quelle: { datensatz: 'MyDeadlift', doi: '10.17632/w5prmmxyt9.1', lizenz: 'CC BY 4.0' },
  referenz: 'Wiederholungszahl 1 je Video aus dem Datensatzaufbau (nicht annotiert)',
  gruppe: { entwicklungImManifest: a.auswahl, ausgewertet: alle.length, gesperrtTest: a.gesperrt, personen: anon.size },
  erstellt: new Date().toISOString(),
  konfig: { modell: 'lite', delegate: 'CPU', aufloesung: '480 (in 640×480 eingepasst)', dekodierung: 'bildgenaues Suchen, mediaTime je Bild' },
  videos: {
    bilder: bilderGesamt,
    ohnePerson: alle.reduce((s, v) => s + v.ohnePerson, 0),
    aufloesungen: [...new Set(alle.map((v) => v.aufloesung))],
    dauerMedianS: r1(median(alle.map((v) => v.dauer))),
    sichtbarkeitMedian: median(alle.map((v) => v.sichtbarkeitMedian)),
    zeitabweichungMaxS: Math.max(0, ...alle.map((v) => v.zeitabweichungMax ?? 0)),
    seitenfehler: alle.filter((v) => v.fehler).length,
  },
  leistung: {
    hinweis: 'Prüfrechner: 4 Kerne, von mehreren Agenten geteilt (Last zeitweise > 40); Werte sind obere Schranken, keine Gerätemessung.',
    msJeErkennungMedian: r1(median(alle.map((v) => v.msJeBild))),
    msJeErkennungP95MedianJeVideo: r1(median(alle.map((v) => v.procP95))),
    msJeErkennungMinJeVideo: r1(Math.min(...alle.map((v) => v.msJeBild))),
    msJeBildGesamtMedian: r1(median(alle.map((v) => v.msJeBildGesamt))),
    sJeVideoMedian: r1(median(alle.map((v) => v.gesamtS))),
    sGesamt: r1(alle.reduce((s, v) => s + v.gesamtS, 0)),
    ladeMsMedian: r1(median(alle.map((v) => v.ladeMs))),
    seitenSpeicherMbMax: Math.max(0, ...alle.map((v) => v.speicherMb ?? 0)),
    seitenSpeicherMbMedian: median(alle.map((v) => v.speicherMb)),
  },
  regeln,
}
const ziel = path.join(WURZEL, `docs/r13/${ds}-ergebnisse.json`)
schreibeJson(ziel, ergebnis, true)

// Berichte für das interne Dashboard (Formate im Kopf von dashboard/app.js), außerhalb des Repos:
// Personen nur pseudonym (P1…), keine Dateinamen.
const berichte = path.join(ERGEBNISSE, 'berichte')
const regelHaupt = 'deadlift'
schreibeJson(path.join(berichte, `${ds}-uebersicht.json`), { art: 'uebersicht', titel: 'MyDeadlift (Entwicklungsgruppe)', datensaetze: 1, personen: anon.size, videos: a.auswahl + a.gesperrt, verarbeitet: alle.length, wiederholungen_real: alle.length }, true)
schreibeJson(path.join(berichte, `${ds}-videos.json`), {
  art: 'videos',
  eintraege: alle.map((v) => ({ video: v.id, datensatz: ds, person: anon.get(v.person), uebung: 'Kreuzheben', perspektive: 'seitlich', gruppe: 'entwicklung', wdh_referenz: 1, wdh_kydon: v.regeln[regelHaupt]?.gezaehlt ?? null, status: v.regeln[regelHaupt]?.ursache?.art ?? (v.regeln[regelHaupt]?.gezaehlt === 1 ? 'richtig' : '–') })),
}, true)
for (const r of regelIds)
  schreibeJson(path.join(berichte, `${ds}-zaehlung-${r}.json`), {
    art: 'verwechslungsmatrix',
    titel: `MyDeadlift: Zählung mit Regel ${r} (Referenz: 1 Wiederholung je Video, Datensatzaufbau)`,
    quelle: 'real',
    klassen: ['0', '1', 'mehr'],
    zeilen: [[0, 0, 0], [regeln[r].gesamt.null, regeln[r].gesamt.eins, regeln[r].gesamt.mehr], [0, 0, 0]],
  }, true)
console.log(JSON.stringify(ergebnis, null, 1))
