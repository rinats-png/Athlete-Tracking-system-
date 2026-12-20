/**
 * R13-M: reale Verwechslungsmatrix — reine Auswertung (ohne Dateizugriff).
 *
 * Eingang je Probe: Manifest-Eintrag (Labels des Datensatzes) und das
 * Ergebnis der Benchmark-Laufzeit (`kydon.benchmark.video.v1`, echter
 * App-Code, jede Regel über jedes Video). Die Labels kommen erst HIER dazu.
 *
 * Ohne Wiederholungsmarken gibt es keine Referenzzahl. Bewertet wird deshalb
 * je Paar (Video × Regel) nur «zählt / zählt nicht» und die Anzahl:
 *   eigene Regel zählt ≥ 1   → erkannt (ob die ANZAHL stimmt, ist offen)
 *   eigene Regel zählt 0     → übersehen (ganzer Satz)
 *   fremde Regel zählt ≥ 1   → Fehlzählung (jede Wiederholung ist falsch)
 * Präzision und Trefferquote gelten deshalb auf Video-Ebene; dazu als
 * Obergrenze der Wiederholungs-Präzision der Anteil eigener Zählungen an allen
 * Zählungen einer Regel.
 */
import { ansichtUnterstuetzt, ERWARTETE_ANSICHT, paarArt, REGEL_ANSICHT, REGELN, UEBUNGEN } from './zuordnung.mjs'

export const FORMAT = 'kydon.r13m.matrix.v1'

const median = (xs) => {
  const s = xs.filter((x) => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b)
  if (!s.length) return null
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const r = (x, st = 3) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10 ** st) / 10 ** st)
const anteil = (a, b) => (b > 0 ? r(a / b) : null)

/** Gründe, aus denen die Regel Zyklen nicht gezählt hat, auf die Fehlerarten verteilt. */
const PERSPEKTIVE = new Set(['view', 'oblique'])
const SICHTBARKEIT = new Set(['occluded', 'lowVisibility', 'workingHandMissing', 'fewFrames'])

/**
 * Ursache, wenn die EIGENE Regel nichts zählt (eine Fehlerart, nach Vorrang):
 * - posenerkennung: Regelpunkte fehlen in über der Hälfte der Bilder, oder
 *   alle Zyklen waren wegen Sichtbarkeit nicht bewertbar
 * - perspektive: Zyklen nur wegen der Ansicht nicht bewertet
 * - bewegungsregel: Zyklen erkannt, aber durch ein Merkmal abgelehnt
 * - zaehlung: kein Zyklus geschlossen (Zustandsautomat/Mindestumfang), Punkte vorhanden
 */
export function ursacheUebersehen(p) {
  const gruende = { ...p.unassessable, ...Object.fromEntries(Object.entries(p.rejected).map(([k, v]) => [`rejected:${k}`, v])) }
  const summe = (pred) => Object.entries(gruende).filter(([k]) => pred(k)).reduce((s, [, v]) => s + v, 0)
  const sicht = summe((k) => SICHTBARKEIT.has(k))
  const persp = summe((k) => PERSPEKTIVE.has(k))
  const abgelehnt = summe((k) => k.startsWith('rejected:'))
  if (p.fehlendAnteil > 0.5) return 'posenerkennung'
  if (p.zyklen === 0) return 'zaehlung'
  if (abgelehnt > 0 && abgelehnt >= persp && abgelehnt >= sicht) return 'bewegungsregel'
  if (persp >= sicht) return 'perspektive'
  return 'posenerkennung'
}

/** Eine Probe → Zeile (Labels + Messung je Regel). */
export function probeAus(eintrag, ergebnis) {
  const e = ergebnis.ergebnis
  const regeln = e.auswertung?.regeln ?? []
  const bilderAnsicht = regeln[0]?.bilder ?? []
  const ansichten = { front: 0, side: 0, unclear: 0 }
  for (const b of bilderAnsicht) ansichten[b.ansicht] = (ansichten[b.ansicht] ?? 0) + 1
  const nB = bilderAnsicht.length
  const mehrheit = nB ? Object.entries(ansichten).sort((a, b) => b[1] - a[1])[0][0] : 'unclear'
  const jeRegel = {}
  for (const R of regeln) {
    const s = R.summary
    const reps = s.reps ?? []
    jeRegel[R.regel] = {
      n: reps.length,
      // Wie mit Aufstellhilfe: nur Wiederholungen, die nach der Freigabe beginnen (Körper, Ansicht, Licht, ruhig 1,5 s).
      nFrei: R.aufstellhilfeFrei == null ? 0 : reps.filter((x) => x.startT >= R.aufstellhilfeFrei).length,
      zyklen: reps.length + (s.skipped?.length ?? 0),
      unassessable: s.unassessable ?? {},
      rejected: s.rejected ?? {},
      fehlendAnteil: R.bilder.length ? r(R.bilder.filter((b) => b.fehlend.length > 0).length / R.bilder.length) : 1,
      romMedian: r(median(reps.map((x) => x.romDeg)), 1),
      dauerMedianS: r(median(reps.map((x) => x.endT - x.startT)), 2),
      zeitBelastbar: reps.filter((x) => x.timed).length,
      kurz: reps.filter((x) => x.endT - x.startT < 0.5).length,
      aufstellhilfeFrei: R.aufstellhilfeFrei,
    }
  }
  return {
    id: eintrag.id,
    person: eintrag.person,
    gruppe: eintrag.gruppe,
    uebung: eintrag.labels.uebung,
    qualitaet: eintrag.labels.qualitaet,
    ansicht: eintrag.labels.ansicht,
    bilder: e.meta.bilder,
    dauerS: r(e.meta.dauer, 2),
    ohnePersonAnteil: anteil(e.meta.ohnePerson, e.meta.bilder),
    fallenGelassen: e.meta.fallenGelassen ?? 0,
    sichtAnteile: { front: anteil(ansichten.front, nB), side: anteil(ansichten.side, nB), unclear: anteil(ansichten.unclear, nB) },
    sichtMehrheit: mehrheit,
    msJeBild: r(median(e.leistung?.procMs ?? []), 1),
    jeRegel,
  }
}

/** Kennzahlen über Proben (eine Gruppe oder mehrere). */
export function kennzahlen(proben) {
  const uebungen = Object.keys(UEBUNGEN)
  // Matrix: Zeilen ausgeführte Übung, Spalten Regel; Zelle = Videos mit Zählung ≥ 1 / Videos, dazu Summe der Zählungen.
  const matrix = uebungen.map((u) => {
    const ps = proben.filter((p) => p.uebung === u)
    return {
      uebung: u,
      videos: ps.length,
      zellen: REGELN.map((R) => {
        const art = paarArt(u, R)
        const unt = ps.filter((p) => ansichtUnterstuetzt(R, p.ansicht))
        const zaehlt = ps.filter((p) => (p.jeRegel[R]?.n ?? 0) > 0)
        return {
          regel: R,
          art,
          videos: ps.length,
          zaehlt: zaehlt.length,
          wiederholungen: ps.reduce((s, p) => s + (p.jeRegel[R]?.n ?? 0), 0),
          videosUnterstuetzt: unt.length,
          zaehltUnterstuetzt: unt.filter((p) => (p.jeRegel[R]?.n ?? 0) > 0).length,
          zaehltMitAufstellhilfe: ps.filter((p) => (p.jeRegel[R]?.nFrei ?? 0) > 0).length,
        }
      }),
    }
  })

  // Je Regel: Video-Präzision und -Trefferquote (eigene Übung), Wiederholungsanteil eigener Zählungen.
  const regeln = REGELN.map((R) => {
    const auswerten = (ps, feld = 'n') => {
      const eigen = ps.filter((p) => paarArt(p.uebung, R) === 'eigen')
      const tp = eigen.filter((p) => p.jeRegel[R][feld] > 0).length
      const fpVideos = ps.filter((p) => paarArt(p.uebung, R) !== 'eigen' && p.jeRegel[R][feld] > 0)
      const repsEigen = eigen.reduce((s, p) => s + p.jeRegel[R][feld], 0)
      const repsFremd = fpVideos.reduce((s, p) => s + p.jeRegel[R][feld], 0)
      return {
        videosEigen: eigen.length,
        videosFremd: ps.length - eigen.length,
        erkannt: tp,
        uebersehen: eigen.length - tp,
        fehlzaehlVideos: fpVideos.length,
        trefferquoteVideo: anteil(tp, eigen.length),
        praezisionVideo: anteil(tp, tp + fpVideos.length),
        wiederholungenEigen: repsEigen,
        wiederholungenFremd: repsFremd,
        praezisionObergrenzeWdh: anteil(repsEigen, repsEigen + repsFremd),
        baselineImmerPraezision: anteil(eigen.length, ps.length),
      }
    }
    const unt = proben.filter((p) => ansichtUnterstuetzt(R, p.ansicht))
    return { regel: R, ansicht: REGEL_ANSICHT[R], alle: auswerten(proben), unterstuetzt: auswerten(unt), mitAufstellhilfe: auswerten(proben, 'nFrei') }
  })

  // Fremde Paare mit Zählung (Negativkontrollen und Fremdübungen).
  const fremdePaare = []
  for (const z of matrix)
    for (const c of z.zellen)
      if (c.art !== 'eigen' && c.zaehlt > 0) fremdePaare.push({ uebung: z.uebung, regel: c.regel, art: c.art, videos: c.videos, zaehlt: c.zaehlt, quoteVideos: anteil(c.zaehlt, c.videos), wiederholungen: c.wiederholungen, videosUnterstuetzt: c.videosUnterstuetzt, zaehltUnterstuetzt: c.zaehltUnterstuetzt })
  fremdePaare.sort((a, b) => b.quoteVideos - a.quoteVideos || b.wiederholungen - a.wiederholungen)
  const paareGesamt = matrix.reduce((s, z) => s + z.zellen.filter((c) => c.art !== 'eigen').length, 0)

  // Übersehen nach Fehlerart (eigene Regel, nur unterstützte Ansicht, sonst ist 0 das gewollte Verhalten).
  const fehlerarten = { posenerkennung: 0, perspektive: 0, bewegungsregel: 0, zaehlung: 0 }
  const uebersehenListe = []
  let eigenUnt = 0
  for (const p of proben)
    for (const R of UEBUNGEN[p.uebung].eigen) {
      if (!ansichtUnterstuetzt(R, p.ansicht)) continue
      eigenUnt++
      const m = p.jeRegel[R]
      if (m.n > 0) continue
      const u = ursacheUebersehen(m)
      fehlerarten[u]++
      uebersehenListe.push({ uebung: p.uebung, regel: R, ansicht: p.ansicht, ursache: u, gruende: { ...m.unassessable, ...Object.fromEntries(Object.entries(m.rejected).map(([k, v]) => [`rejected:${k}`, v])) } })
    }
  const gruendeUebersehen = {}
  for (const x of uebersehenListe) for (const [k, v] of Object.entries(x.gruende)) gruendeUebersehen[k] = (gruendeUebersehen[k] ?? 0) + v

  // Fremdzählungen in einer Ansicht, die die Regel gar nicht bewertet (Perspektivprüfung der Regel versagt).
  let fremdNichtUnterstuetzt = 0
  let fremdUnterstuetzt = 0
  for (const p of proben)
    for (const R of REGELN) {
      if (paarArt(p.uebung, R) === 'eigen' || !(p.jeRegel[R]?.n > 0)) continue
      if (ansichtUnterstuetzt(R, p.ansicht)) fremdUnterstuetzt++
      else fremdNichtUnterstuetzt++
    }

  // Perspektiverkennung: Mehrheit von estimateView je Video gegen die Kameraansicht des Datensatzes.
  const sichtKlassen = ['front', 'side', 'unclear']
  const perspektive = { klassen: ['front', 'side', 'diagonal'], erkannt: sichtKlassen, zeilen: [], jeUebung: {} }
  for (const a of ['front', 'side', 'diagonal']) perspektive.zeilen.push(sichtKlassen.map((s) => proben.filter((p) => p.ansicht === a && p.sichtMehrheit === s).length))
  const richtig = proben.filter((p) => p.sichtMehrheit === ERWARTETE_ANSICHT[p.ansicht]).length
  perspektive.videoGenauigkeit = anteil(richtig, proben.length)
  const bildRichtig = proben.reduce((s, p) => s + (p.sichtAnteile[ERWARTETE_ANSICHT[p.ansicht]] ?? 0) * p.bilder, 0)
  const bilderGesamt = proben.reduce((s, p) => s + p.bilder, 0)
  perspektive.bildGenauigkeit = anteil(bildRichtig, bilderGesamt)
  // Triviale Baseline: immer die häufigste Ansicht der Stichprobe raten.
  const haeufigste = Math.max(...['front', 'side', 'diagonal'].map((a) => proben.filter((p) => p.ansicht === a).length))
  perspektive.baselineHaeufigste = anteil(haeufigste, proben.length)
  for (const u of uebungen) {
    const ps = proben.filter((p) => p.uebung === u)
    perspektive.jeUebung[u] = { videos: ps.length, richtig: ps.filter((p) => p.sichtMehrheit === ERWARTETE_ANSICHT[p.ansicht]).length }
  }
  // Seitlich vs. frontal getrennt (nur diese beiden kennt die App)
  perspektive.seitlichAlsSeitlich = anteil(proben.filter((p) => p.ansicht === 'side' && p.sichtMehrheit === 'side').length, proben.filter((p) => p.ansicht === 'side').length)
  perspektive.frontalAlsFrontal = anteil(proben.filter((p) => p.ansicht === 'front' && p.sichtMehrheit === 'front').length, proben.filter((p) => p.ansicht === 'front').length)

  // Mehrere Ansichten derselben Ausführung (Person × Übung × Qualität): Zählung der eigenen Regel je Ansicht.
  const ereignisse = new Map()
  for (const p of proben) {
    const k = `${p.person}|${p.uebung}|${p.qualitaet}`
    ereignisse.set(k, [...(ereignisse.get(k) ?? []), p])
  }
  const multiView = { ereignisse: 0, dauerGleich: 0, eigeneRegelGleicheZahl: 0, eigeneRegelVergleichbar: 0, romJeAnsicht: {} }
  for (const ps of ereignisse.values()) {
    if (ps.length < 2) continue
    multiView.ereignisse++
    const d = ps.map((p) => p.dauerS)
    if (Math.max(...d) - Math.min(...d) <= 1) multiView.dauerGleich++
    for (const R of UEBUNGEN[ps[0].uebung].eigen.slice(0, 1)) {
      multiView.eigeneRegelVergleichbar++
      if (new Set(ps.map((p) => p.jeRegel[R].n)).size === 1) multiView.eigeneRegelGleicheZahl++
    }
  }
  for (const u of uebungen)
    for (const R of UEBUNGEN[u].eigen.slice(0, 1)) {
      multiView.romJeAnsicht[`${u}/${R}`] = Object.fromEntries(['front', 'side', 'diagonal'].map((a) => [a, r(median(proben.filter((p) => p.uebung === u && p.ansicht === a).map((p) => p.jeRegel[R].romMedian)), 1)]))
    }

  // Zeitliche Auswertung (eigene Regel, gezählte Wiederholungen).
  let wdh = 0
  let belastbar = 0
  let kurz = 0
  const dauern = []
  for (const p of proben)
    for (const R of UEBUNGEN[p.uebung].eigen) {
      const m = p.jeRegel[R]
      wdh += m.n
      belastbar += m.zeitBelastbar
      kurz += m.kurz
      if (m.n) dauern.push(m.dauerMedianS)
    }
  const zeit = { wiederholungenEigen: wdh, zeitBelastbar: belastbar, anteilBelastbar: anteil(belastbar, wdh), kuerzerAls05s: kurz, dauerMedianS: r(median(dauern), 2), fallenGelasseneBilder: proben.reduce((s, p) => s + p.fallenGelassen, 0) }

  // Posenerkennung allgemein
  const pose = {
    bilder: bilderGesamt,
    ohnePersonAnteil: anteil(proben.reduce((s, p) => s + (p.ohnePersonAnteil ?? 0) * p.bilder, 0), bilderGesamt),
    videosOhnePersonUeber50: proben.filter((p) => (p.ohnePersonAnteil ?? 0) > 0.5).length,
    msJeBildMedian: r(median(proben.map((p) => p.msJeBild)), 1),
  }

  // Anzahl je eigener Regel (ohne Referenz: nur Verteilung)
  const anzahlEigen = {}
  for (const u of uebungen)
    for (const R of UEBUNGEN[u].eigen) {
      const ns = proben.filter((p) => p.uebung === u && ansichtUnterstuetzt(R, p.ansicht)).map((p) => p.jeRegel[R].n)
      anzahlEigen[`${u}/${R}`] = { videos: ns.length, null: ns.filter((n) => n === 0).length, median: median(ns), min: ns.length ? Math.min(...ns) : null, max: ns.length ? Math.max(...ns) : null }
    }

  return {
    umfang: {
      videos: proben.length,
      personen: new Set(proben.map((p) => p.person)).size,
      jeUebung: Object.fromEntries(uebungen.map((u) => [u, proben.filter((p) => p.uebung === u).length])),
      jeAnsicht: Object.fromEntries(['front', 'side', 'diagonal'].map((a) => [a, proben.filter((p) => p.ansicht === a).length])),
      jeQualitaet: { good: proben.filter((p) => p.qualitaet === 'good').length, bad: proben.filter((p) => p.qualitaet === 'bad').length },
      bilder: bilderGesamt,
    },
    matrix,
    regeln,
    fremdePaare,
    fremdePaareGesamt: paareGesamt,
    fremdePaareMitZaehlung: fremdePaare.length,
    fremdePaareUeber10: fremdePaare.filter((p) => p.quoteVideos > 0.1).length,
    fremdePaareUeber50: fremdePaare.filter((p) => p.quoteVideos >= 0.5).length,
    // Mit Aufstellhilfe (App-Standard ohne «Ohne Haken zählen»): fremde Paare, die nach der Freigabe noch zählen.
    fremdePaareMitAufstellhilfe: matrix.reduce((s, z) => s + z.zellen.filter((c) => c.art !== 'eigen' && c.zaehltMitAufstellhilfe > 0).length, 0),
    fremdVideosMitAufstellhilfe: matrix.reduce((s, z) => s + z.zellen.filter((c) => c.art !== 'eigen').reduce((t, c) => t + c.zaehltMitAufstellhilfe, 0), 0),
    fremdVideosOhneAufstellhilfe: matrix.reduce((s, z) => s + z.zellen.filter((c) => c.art !== 'eigen').reduce((t, c) => t + c.zaehlt, 0), 0),
    negativkontrollen: Object.fromEntries(uebungen.filter((u) => UEBUNGEN[u].eigen.length === 0).map((u) => {
      const ps = proben.filter((p) => p.uebung === u)
      return [u, { videos: ps.length, videosMitIrgendeinerZaehlung: ps.filter((p) => REGELN.some((R) => p.jeRegel[R].n > 0)).length, regelnMitZaehlung: REGELN.filter((R) => ps.some((p) => p.jeRegel[R].n > 0)).length, wiederholungen: ps.reduce((s, p) => s + REGELN.reduce((t, R) => t + p.jeRegel[R].n, 0), 0) }]
    })),
    fehler: {
      eigeneRegelUnterstuetzt: eigenUnt,
      uebersehen: uebersehenListe.length,
      uebersehenNachArt: fehlerarten,
      gruendeUebersehen,
      fremdZaehlungenPaare: { unterstuetzteAnsicht: fremdUnterstuetzt, nichtUnterstuetzteAnsicht: fremdNichtUnterstuetzt },
    },
    anzahlEigen,
    perspektive,
    multiView,
    zeit,
    pose,
  }
}

/**
 * Abgleich mit der synthetischen Matrix (R12.19b, Prüfdaten): je Paar
 * (ausgeführt × Regel), für das es auf beiden Seiten eine Bewegung gibt.
 * Synthetisch: Quote = Zählungen / wahre Wiederholungen; real: Anteil der
 * Videos mit Zählung. Beide Maße sind verschieden, verglichen wird nur, ob
 * das Paar auffällig ist (Schwelle 10 %).
 */
export function abgleichSynthetisch(kz, synthetischPaare, schwelle = 0.1) {
  const syn = new Map(synthetischPaare.map((p) => [`${p.bewegung}|${p.regel}`, p]))
  const aus = []
  for (const z of kz.matrix) {
    const sb = UEBUNGEN[z.uebung].synthetisch
    if (!sb) continue
    for (const c of z.zellen) {
      if (c.art === 'eigen') continue
      const s = syn.get(`${sb}|${c.regel}`)
      const q = s?.quote ?? 0
      const qReal = c.videos ? c.zaehlt / c.videos : 0
      const synAuff = q >= schwelle
      const realAuff = qReal >= schwelle
      if (!synAuff && !realAuff) continue
      aus.push({ uebung: z.uebung, synthetisch: sb, regel: c.regel, art: c.art, quoteSynthetisch: r(q), quoteRealVideos: r(qReal), videos: c.videos, befund: synAuff && realAuff ? 'bestaetigt' : synAuff ? 'nur_synthetisch' : 'nur_real' })
    }
  }
  const zaehle = (b) => aus.filter((x) => x.befund === b).length
  return { schwelle, paare: aus, bestaetigt: zaehle('bestaetigt'), nurSynthetisch: zaehle('nur_synthetisch'), nurReal: zaehle('nur_real') }
}

/** Bericht für das Dashboard (art «verwechslungsmatrix»; Spalten ≠ Zeilen). */
export function dashboardMatrix(kz, titel) {
  return {
    art: 'verwechslungsmatrix',
    titel,
    quelle: 'real',
    referenz: 'Original-Datensatzlabels (Übung, Ansicht); keine Wiederholungsmarken – Zelle = Videos, in denen die Regel ≥ 1 Wiederholung zählt',
    klassen: kz.matrix.map((z) => z.uebung),
    spalten: REGELN,
    zeilen: kz.matrix.map((z) => z.zellen.map((c) => c.zaehlt)),
    videosJeZeile: kz.matrix.map((z) => z.videos),
  }
}
