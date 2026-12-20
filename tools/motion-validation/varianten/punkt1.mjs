/**
 * Punkt 1: gepaarte Fehleranalyse MediaPipe ↔ RTMPose (MyDeadlift, 131 Entwicklungsvideos).
 * Aufruf über `npm run motion:varianten -- fehleranalyse`.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { AUSGABE, ERGEBNIS, entwicklungsvideos, ladeMediapipe, ladeRtmpose } from './daten.mjs'
import { ausgangsstellung, bewegung, GELENKE, klasse, lage, sichtbarkeit, ursache, vierFelder } from './fehleranalyse.mjs'
import { anteilText, clusterBootstrap, mannWhitney, mcnemarCluster, mcnemarExakt, median, quantil, runde, wilson } from './statistik.mjs'

const QUELLEN = ['mediapipe', 'rtmpose-schwelle', 'rtmpose-roh']

function modus(xs) {
  const z = new Map()
  for (const x of xs) if (x != null) z.set(x, (z.get(x) ?? 0) + 1)
  let best = null
  for (const [k, n] of z) if (best == null || n > z.get(best)) best = k
  return best
}

export function videoRecords(k) {
  const out = []
  for (const v of entwicklungsvideos()) {
    const mp = ladeMediapipe(v.sha)
    const rs = ladeRtmpose(v.sha, 'schwelle')
    const rr = ladeRtmpose(v.sha, 'roh')
    if (!mp || !rs || !rr) throw new Error(`Punkte fehlen für ${v.id}`)
    const rec = { id: v.id, person: v.person, kategorie: v.kategorie, bilder: mp.bilder.length, lage: lage(mp.bilder), quellen: {} }
    for (const [name, d] of [['mediapipe', mp], ['rtmpose-schwelle', rs], ['rtmpose-roh', rr]]) {
      const lauf = k.zaehle(d.bilder, 'deadlift', d.aspect, { winkel: true })
      lauf.zeiten = d.bilder.map((b) => b.t)
      const nachT = (t) => d.bilder.reduce((best, b) => (Math.abs(b.t - t) < Math.abs(best.t - t) ? b : best), d.bilder[0])
      const ansichten = d.bilder.map((b) => k.estimateView(b.punkte ? k.appLandmarks(b.punkte) : null, d.aspect))
      const sicht = name === 'mediapipe' ? sichtbarkeit(d.bilder, 0.5) : sichtbarkeit(d.bilder, name === 'rtmpose-roh' ? 0.5 : 0.3, d.konfidenz)
      rec.quellen[name] = {
        n: lauf.wdh.length,
        klasse: klasse(lauf.wdh.length),
        ursache: ursache(lauf, nachT),
        seite: modus(lauf.seite) === 0 ? 'L' : modus(lauf.seite) === 1 ? 'R' : null,
        seitenwechsel: lauf.seite.reduce((n, s, i, a) => n + (i > 0 && s != null && a[i - 1] != null && s !== a[i - 1] ? 1 : 0), 0),
        ansichtSeitlich: runde(ansichten.filter((a) => a === 'side').length / ansichten.length),
        sichtbarkeit: sicht,
        bewegung: bewegung(lauf),
        start: ausgangsstellung(lauf),
        wdh: lauf.wdh.map((r) => ({ startT: r.startT, turnT: r.turnT, endT: r.endT, rom: r.romDeg, speed: r.speed })),
      }
    }
    out.push(rec)
  }
  return out
}

const ok = (r, q) => r.quellen[q].klasse === 'richtig'

function paarAuswertung(recs, a, b) {
  const paare = recs.map((r) => ({ a: ok(r, a), b: ok(r, b), person: r.person }))
  const t = vierFelder(paare)
  const personen = [...new Set(recs.map((r) => r.person))].sort()
  const jePerson = personen.map((p) => {
    const x = vierFelder(paare.filter((q) => q.person === p))
    return { person: p, ...x, b: x.nurA, c: x.nurB }
  })
  const diff = clusterBootstrap(recs, (r) => r.person, (rs) => (rs.filter((r) => ok(r, b)).length - rs.filter((r) => ok(r, a)).length) / rs.length)
  return {
    a,
    b,
    tafel: t,
    mcnemar: mcnemarExakt(t.nurA, t.nurB),
    mcnemarCluster: mcnemarCluster(jePerson),
    differenzBminusA: diff,
    jePerson,
  }
}

function ursachenTafel(recs, filter, q) {
  const z = {}
  for (const r of recs.filter(filter)) {
    const u = r.quellen[q].ursache
    const key = u.art + (u.merkmal ? `:${u.merkmal}` : '')
    z[key] = (z[key] ?? 0) + 1
  }
  return z
}

function aufgeschluesselt(recs, schluessel) {
  const gruppen = new Map()
  for (const r of recs) {
    const g = schluessel(r)
    if (g == null) continue
    if (!gruppen.has(g)) gruppen.set(g, [])
    gruppen.get(g).push(r)
  }
  const out = {}
  for (const [g, rs] of [...gruppen].sort()) {
    out[g] = { n: rs.length }
    for (const q of QUELLEN) out[g][q] = wilson(rs.filter((r) => ok(r, q)).length, rs.length)
  }
  return out
}

/** Sichtbarkeit je Gelenk: richtig gegen falsch gezählt, je Quelle; zusätzlich innerhalb der Personen (Median der Differenzen). */
function sichtbarkeitVergleich(recs) {
  const out = {}
  for (const q of QUELLEN) {
    out[q] = {}
    for (const g of GELENKE)
      for (const s of ['L', 'R']) {
        const key = `${g}_${s}`
        const wert = (r) => r.quellen[q].sichtbarkeit[key].anteil
        const gut = recs.filter((r) => ok(r, q)).map(wert)
        const schlecht = recs.filter((r) => !ok(r, q)).map(wert)
        const innerhalb = []
        for (const p of new Set(recs.map((r) => r.person))) {
          const rp = recs.filter((r) => r.person === p)
          const g1 = rp.filter((r) => ok(r, q)).map(wert)
          const g0 = rp.filter((r) => !ok(r, q)).map(wert)
          if (g1.length && g0.length) innerhalb.push({ person: p, diff: runde(median(g1) - median(g0)), n1: g1.length, n0: g0.length })
        }
        out[q][key] = { alle: runde(median(recs.map(wert))), richtig: runde(median(gut)), falsch: runde(median(schlecht)), test: mannWhitney(gut, schlecht), innerhalbPerson: innerhalb }
      }
  }
  return out
}

function terzile(recs, wert) {
  const v = recs.map(wert).filter((x) => x != null)
  const g1 = quantil(v, 1 / 3)
  const g2 = quantil(v, 2 / 3)
  return { grenzen: [g1, g2], von: (r) => (wert(r) == null ? null : wert(r) <= g1 ? '1 niedrig' : wert(r) <= g2 ? '2 mittel' : '3 hoch') }
}

export function punkt1(k) {
  const recs = videoRecords(k)
  const quoten = Object.fromEntries(QUELLEN.map((q) => [q, { ...wilson(recs.filter((r) => ok(r, q)).length, recs.length), verteilung: recs.reduce((z, r) => ({ ...z, [r.quellen[q].n]: (z[r.quellen[q].n] ?? 0) + 1 }), {}) }]))
  const paarS = paarAuswertung(recs, 'mediapipe', 'rtmpose-schwelle')
  const paarR = paarAuswertung(recs, 'mediapipe', 'rtmpose-roh')
  const felder = {
    beide_richtig: (r) => ok(r, 'mediapipe') && ok(r, 'rtmpose-schwelle'),
    nur_mediapipe: (r) => ok(r, 'mediapipe') && !ok(r, 'rtmpose-schwelle'),
    nur_rtmpose: (r) => !ok(r, 'mediapipe') && ok(r, 'rtmpose-schwelle'),
    beide_falsch: (r) => !ok(r, 'mediapipe') && !ok(r, 'rtmpose-schwelle'),
  }
  const ursachen = Object.fromEntries(Object.entries(felder).map(([f, fn]) => [f, { n: recs.filter(fn).length, mediapipe: ursachenTafel(recs, fn, 'mediapipe'), 'rtmpose-schwelle': ursachenTafel(recs, fn, 'rtmpose-schwelle'), 'rtmpose-roh': ursachenTafel(recs, fn, 'rtmpose-roh'), personen: recs.filter(fn).reduce((z, r) => ({ ...z, [r.person]: (z[r.person] ?? 0) + 1 }), {}) }]))
  const tempo = terzile(recs, (r) => r.quellen['rtmpose-schwelle'].bewegung.spitzeGradS ?? r.quellen.mediapipe.bewegung.spitzeGradS)
  const dauer = terzile(recs, (r) => r.quellen['rtmpose-schwelle'].bewegung.hebenS ?? r.quellen.mediapipe.bewegung.hebenS)
  const startRt = terzile(recs, (r) => r.quellen['rtmpose-schwelle'].start.kneeHipRatio)
  const startHuefte = terzile(recs, (r) => r.quellen['rtmpose-schwelle'].start.startHuefte)
  const ansicht = (r) => (r.quellen.mediapipe.ansichtSeitlich >= 0.95 ? '≥ 95 % seitlich' : '< 95 % seitlich')
  const rest = recs.filter((r) => r.quellen.mediapipe.n === 0 && r.quellen.mediapipe.ursache.art.startsWith('nicht_geschlossen'))
  // Zeitliche Bestätigung: «richtig» heißt nur «genau 1». Stimmt der Zeitraum der gezählten
  // Wiederholung mit dem der anderen Quelle überein? Sonst ist der Treffer womöglich zufällig
  // (Scheinzyklus gezählt, echte Wiederholung verworfen).
  const ueberlapp = (a, b) => Math.max(0, Math.min(a.endT, b.endT) - Math.max(a.startT, b.startT)) / Math.max(1e-6, Math.max(a.endT - a.startT, b.endT - b.startT))
  const beide = recs.filter((r) => ok(r, 'mediapipe') && ok(r, 'rtmpose-schwelle'))
  const unbestaetigt = beide.filter((r) => ueberlapp(r.quellen.mediapipe.wdh[0], r.quellen['rtmpose-schwelle'].wdh[0]) < 0.5)
  const zeitlich = { geprueft: beide.length, regel: 'Überlappung der gezählten Wiederholung beider Quellen ≥ 50 % der längeren', unbestaetigt: unbestaetigt.map((r) => ({ video: r.id.slice(0, 16), person: r.person, mediapipe: r.quellen.mediapipe.wdh[0], rtmpose: r.quellen['rtmpose-schwelle'].wdh[0] })) }
  return {
    recs,
    bericht: {
      n: recs.length,
      personen: [...new Set(recs.map((r) => r.person))].length,
      quoten,
      paar: { schwelle: paarS, roh: paarR },
      zeitlichBestaetigt: zeitlich,
      ursachen,
      jePerson: aufgeschluesselt(recs, (r) => r.person),
      jeKategorie: aufgeschluesselt(recs, (r) => r.kategorie),
      jeNaherSeite: aufgeschluesselt(recs, (r) => r.lage.naheSeite),
      jeBlick: aufgeschluesselt(recs, (r) => r.lage.blick),
      jeZaehlseiteMP: aufgeschluesselt(recs, (r) => r.quellen.mediapipe.seite),
      jeAnsicht: aufgeschluesselt(recs, ansicht),
      jeTempo: { grenzenGradS: tempo.grenzen, gruppen: aufgeschluesselt(recs, tempo.von) },
      jeHebedauer: { grenzenS: dauer.grenzen, gruppen: aufgeschluesselt(recs, dauer.von) },
      jeStartKneeHipRatio: { grenzen: startRt.grenzen, gruppen: aufgeschluesselt(recs, startRt.von), quelle: 'rtmpose-schwelle' },
      jeStartHueftwinkel: { grenzen: startHuefte.grenzen, gruppen: aufgeschluesselt(recs, startHuefte.von), quelle: 'rtmpose-schwelle' },
      sichtbarkeit: sichtbarkeitVergleich(recs),
      seitenwechsel: Object.fromEntries(QUELLEN.map((q) => [q, { videosMitWechsel: recs.filter((r) => r.quellen[q].seitenwechsel > 0).length, richtigMitWechsel: recs.filter((r) => r.quellen[q].seitenwechsel > 0 && ok(r, q)).length }])),
      nullzaehlungen: Object.fromEntries(QUELLEN.map((q) => [q, recs.filter((r) => r.quellen[q].n === 0).reduce((z, r) => {
        const u = r.quellen[q].ursache
        const key = u.art + (u.merkmal ? `:${u.merkmal}` : '')
        return { ...z, [key]: (z[key] ?? 0) + 1 }
      }, {})])),
      siebenundzwanzigste: rest.map((r) => ({ video: r.id, person: r.person, kategorie: r.kategorie, mediapipe: r.quellen.mediapipe.ursache, rtmpose: { schwelle: r.quellen['rtmpose-schwelle'].n, roh: r.quellen['rtmpose-roh'].n, ursacheSchwelle: r.quellen['rtmpose-schwelle'].ursache } })),
    },
  }
}

export function schreibePunkt1(k, berichtOrdner = path.join(ERGEBNIS, 'berichte'), repoOrdner = null) {
  const { recs, bericht } = punkt1(k)
  mkdirSync(path.join(AUSGABE, 'fehleranalyse'), { recursive: true })
  writeFileSync(path.join(AUSGABE, 'fehleranalyse', 'videos.json'), JSON.stringify(recs, null, 1))
  writeFileSync(path.join(AUSGABE, 'fehleranalyse', 'bericht.json'), JSON.stringify(bericht, null, 1))
  // Dashboard: Vier-Felder-Tafel als Verwechslungsmatrix, Quoten als Verfahrensvergleich.
  const t = bericht.paar.schwelle.tafel
  const dashboard = [
    { datei: 'r13-20k-vierfelder.json', daten: { art: 'verwechslungsmatrix', titel: 'MyDeadlift, Regel deadlift: MediaPipe (Zeilen) gegen RTMPose-Schwelle (Spalten), richtig/falsch gezählt', quelle: 'real', klassen: ['richtig', 'falsch'], zeilen: [[t.beide, t.nurA], [t.nurB, t.keins]] } },
    {
      datei: 'r13-20k-modelle-mydeadlift.json',
      daten: {
        art: 'verfahrensvergleich',
        titel: 'MyDeadlift, genau 1 gezählt, je Person (Wilson 95 %)',
        metriken: ['genau1', 'lo', 'hi'],
        eintraege: Object.entries(bericht.jePerson).flatMap(([p, g]) => QUELLEN.map((q) => ({ uebung: `Kreuzheben ${p}`, verfahren: q, genau1: g[q].p, lo: g[q].lo, hi: g[q].hi, n: g.n }))),
      },
    },
  ]
  mkdirSync(berichtOrdner, { recursive: true })
  for (const d of dashboard) {
    writeFileSync(path.join(berichtOrdner, d.datei), JSON.stringify(d.daten, null, 1))
    if (repoOrdner) writeFileSync(path.join(repoOrdner, d.datei), JSON.stringify(d.daten, null, 1) + '\n')
  }
  return bericht
}

export function punkt1Text(b) {
  const t = b.paar.schwelle.tafel
  const z = []
  z.push(`Quoten genau 1: MediaPipe ${anteilText(b.quoten.mediapipe.k, b.n)}, RTMPose-Schwelle ${anteilText(b.quoten['rtmpose-schwelle'].k, b.n)}, RTMPose-roh ${anteilText(b.quoten['rtmpose-roh'].k, b.n)}`)
  z.push(`Zeitlich nicht bestätigt (beide genau 1, Überlappung < 50 %): ${b.zeitlichBestaetigt.unbestaetigt.length} von ${b.zeitlichBestaetigt.geprueft}`)
  z.push(`Vier Felder (MP × RT-Schwelle): beide richtig ${t.beide}, nur MP ${t.nurA}, nur RT ${t.nurB}, beide falsch ${t.keins}; McNemar exakt p = ${b.paar.schwelle.mcnemar.p}; Cluster-McNemar p = ${b.paar.schwelle.mcnemarCluster.p}`)
  return z.join('\n')
}
