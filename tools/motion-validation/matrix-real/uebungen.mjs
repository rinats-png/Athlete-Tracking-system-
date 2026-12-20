/**
 * R13-M/Aufträge B und C: Übersicht je Übung, Wilson-Intervalle, Reifegrad A–E
 * und Analyse der Trizepsstrecken-Fehlzählungen. Reine Funktionen über
 * Proben aus auswertung.mjs (probeAus). Keine Erkennung, keine Dateizugriffe.
 *
 * Ohne Wiederholungsmarken (Datensatz A) sind Präzision, Recall, F1 und die
 * exakte Satztrefferquote NICHT bestimmbar. Angegeben wird nur die Videoebene:
 * «Video mit eigener Regelzählung» (kein Recall) und «Video mit fremder
 * Zählung» (keine Präzision). Die Gliederung ist hier fest; die Schwellen der
 * Reifegrade stehen in ZIELE und sind eine Festlegung dieses Pakets (keine
 * Normwerte, keine Quelle), vor der Auswertung eingefroren.
 */
import { REGEL_ANSICHT, UEBUNGEN, ansichtUnterstuetzt, paarArt } from './zuordnung.mjs'
import { ursacheUebersehen } from './auswertung.mjs'

/** Wilson-Score-Intervall (95 %, z = 1,96). Ohne Nenner: null. */
export function wilson(k, n, z = 1.96) {
  if (!n) return { anteil: null, untergrenze: null, obergrenze: null, n: 0, k: 0 }
  const p = k / n
  const z2 = z * z
  const mitte = (p + z2 / (2 * n)) / (1 + z2 / n)
  const halb = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n)
  const r = (x) => Math.round(x * 1000) / 1000
  return { anteil: r(p), untergrenze: r(Math.max(0, mitte - halb)), obergrenze: r(Math.min(1, mitte + halb)), n, k }
}

/**
 * Schwellen für die Reifegrade (Festlegung R13-M, vor der Auswertung).
 * - C (nur Vorschlag): Videoanteil mit eigener Zählung, Untergrenze ≥ 0,5.
 * - B/A: nur mit Wiederholungsmarken (Präzision und Recall gemessen, jeweils
 *   Untergrenze des Wilson-Intervalls); ohne Marken nicht erreichbar.
 */
export const ZIELE = {
  E: { videos: 10, personen: 3 },
  C: { videos: 10, personen: 3, trefferUntergrenze: 0.5 },
  B: { videos: 20, personen: 4, praezisionUntergrenze: 0.75, recallUntergrenze: 0.75, perspektivenMin: 5, perspektivenAnzahl: 2 },
  A: { videos: 30, personen: 5, praezisionUntergrenze: 0.9, recallUntergrenze: 0.9, perspektivenMin: 5, perspektivenAnzahl: 2, negativVideos: 30 },
}

/**
 * Reifegrad einer Übung.
 * u: { eigen: boolean, videos, personen, trefferUG (Wilson-UG, Videoebene),
 *      referenz: boolean (Wiederholungsmarken vorhanden), praezisionUG, recallUG,
 *      perspektiven: {front, side, diagonal} (Videos je Ansicht), negativVideos }
 * Ergebnis: { stufe, begruendung: [] } — jede nicht erfüllte Bedingung wird genannt.
 */
export function reifegrad(u) {
  const gruende = []
  const umfang = u.videos >= ZIELE.E.videos && u.personen >= ZIELE.E.personen
  if (!umfang) {
    gruende.push(`Umfang zu klein (${u.videos} Videos, ${u.personen} Personen; Mindestwert ${ZIELE.E.videos} Videos, ${ZIELE.E.personen} Personen)`)
    return { stufe: 'E', begruendung: gruende }
  }
  if (!u.eigen) {
    gruende.push('keine KYDON-Regel für diese Übung (Negativkontrolle)')
    return { stufe: 'D', begruendung: gruende }
  }
  // Mit Referenz: A und B prüfen. Ohne Referenz wird nie A oder B vergeben.
  const perspektivenOk = (min) => Object.values(u.perspektiven ?? {}).filter((n) => n >= min).length >= ZIELE.A.perspektivenAnzahl
  if (u.referenz) {
    const a = ZIELE.A
    const pa = []
    if (u.videos < a.videos) pa.push(`Videos ${u.videos} < ${a.videos}`)
    if (u.personen < a.personen) pa.push(`Personen ${u.personen} < ${a.personen}`)
    if (!(u.praezisionUG >= a.praezisionUntergrenze)) pa.push(`Präzision-Untergrenze ${u.praezisionUG} < ${a.praezisionUntergrenze}`)
    if (!(u.recallUG >= a.recallUntergrenze)) pa.push(`Recall-Untergrenze ${u.recallUG} < ${a.recallUntergrenze}`)
    if (!perspektivenOk(a.perspektivenMin)) pa.push(`weniger als ${a.perspektivenAnzahl} Ansichten mit je ≥ ${a.perspektivenMin} Videos`)
    if (!(u.negativVideos >= a.negativVideos)) pa.push(`Negativvideos ${u.negativVideos} < ${a.negativVideos}`)
    if (!pa.length) return { stufe: 'A', begruendung: [] }
    const b = ZIELE.B
    const pb = []
    if (u.videos < b.videos) pb.push(`Videos ${u.videos} < ${b.videos}`)
    if (u.personen < b.personen) pb.push(`Personen ${u.personen} < ${b.personen}`)
    if (!(u.praezisionUG >= b.praezisionUntergrenze)) pb.push(`Präzision-Untergrenze ${u.praezisionUG} < ${b.praezisionUntergrenze}`)
    if (!(u.recallUG >= b.recallUntergrenze)) pb.push(`Recall-Untergrenze ${u.recallUG} < ${b.recallUntergrenze}`)
    if (!perspektivenOk(b.perspektivenMin)) pb.push(`weniger als ${b.perspektivenAnzahl} Ansichten mit je ≥ ${b.perspektivenMin} Videos`)
    if (!pb.length) return { stufe: 'B', begruendung: [`A nicht erreicht: ${pa.join('; ')}`] }
    gruende.push(`A nicht erreicht: ${pa.join('; ')}`, `B nicht erreicht: ${pb.join('; ')}`)
  } else {
    gruende.push('keine Wiederholungsmarken: Präzision und Recall nicht bestimmbar, daher nicht über C hinaus')
  }
  if (u.trefferUG >= ZIELE.C.trefferUntergrenze) return { stufe: 'C', begruendung: gruende }
  gruende.push(`Videoanteil mit eigener Zählung, Untergrenze ${u.trefferUG} < ${ZIELE.C.trefferUntergrenze}: automatische Zählung nicht belastbar`)
  return { stufe: 'D', begruendung: gruende }
}

const ANSICHTEN = ['front', 'side', 'diagonal']
const ursacheVonVideo = (p, eigen) => {
  // Eigene Regel mit den meisten Zyklen bestimmt die Fehlerart der übersehenen Wiederholung.
  const r = eigen.map((R) => p.jeRegel[R]).filter(Boolean).sort((a, b) => b.zyklen - a.zyklen)[0]
  if (!r) return 'keine_eigene_regel'
  return ursacheUebersehen({ ...r, rejected: r.rejected ?? {}, unassessable: r.unassessable ?? {} })
}

/** Je Übung: Umfang, Videoebene, Ansicht, Verwechslungen, Fehlerarten, Reifegrad. */
export function uebersichtJeUebung(proben) {
  const alle = proben
  const negativGesamt = (label) => alle.filter((p) => p.uebung !== label).length
  const zeilen = Object.keys(UEBUNGEN).map((kennung) => {
    const u = UEBUNGEN[kennung]
    const ps = alle.filter((p) => p.uebung === kennung)
    const eigen = u.eigen
    const personen = new Set(ps.map((p) => p.person)).size
    const qualitaet = { good: ps.filter((p) => p.qualitaet === 'good').length, bad: ps.filter((p) => p.qualitaet === 'bad').length }
    const eigenZaehlt = ps.filter((p) => eigen.some((R) => p.jeRegel[R]?.n >= 1)).length
    const eigenWdh = ps.reduce((s, p) => s + eigen.reduce((t, R) => t + (p.jeRegel[R]?.n ?? 0), 0), 0)
    const fremd = ps.map((p) => ({ p, rs: Object.keys(p.jeRegel).filter((R) => !eigen.includes(R) && p.jeRegel[R].n >= 1) }))
    const fremdVideos = fremd.filter((x) => x.rs.length).length
    const fremdWdh = fremd.reduce((s, x) => s + x.rs.reduce((t, R) => t + x.p.jeRegel[R].n, 0), 0)
    const verwechslungen = {}
    for (const { p, rs } of fremd) for (const R of rs) {
      const e = (verwechslungen[R] ??= { videos: 0, wiederholungen: 0, art: paarArt(kennung, R) })
      e.videos += 1
      e.wiederholungen += p.jeRegel[R].n
    }
    const topVerwechslungen = Object.entries(verwechslungen).sort((a, b) => b[1].videos - a[1].videos || b[1].wiederholungen - a[1].wiederholungen).slice(0, 3).map(([regel, e]) => ({ regel, ...e }))
    const ursachen = {}
    if (eigen.length) for (const p of ps) if (!eigen.some((R) => p.jeRegel[R]?.n >= 1)) {
      const k = ursacheVonVideo(p, eigen)
      ursachen[k] = (ursachen[k] ?? 0) + 1
    }
    // Je Kameraansicht des Labels: eigene Regel wird nur gewertet, wenn sie diese Ansicht unterstützt.
    const ansichten = Object.fromEntries(ANSICHTEN.map((a) => {
      const pa = ps.filter((p) => p.ansicht === a)
      const unterstuetzt = eigen.some((R) => ansichtUnterstuetzt(R, a))
      const treffer = unterstuetzt ? pa.filter((p) => eigen.some((R) => p.jeRegel[R]?.n >= 1)).length : null
      return [a, { videos: pa.length, eigenZaehlt: treffer, anteil: treffer == null ? null : wilson(treffer, pa.length), regelUnterstuetzt: eigen.length ? unterstuetzt : null }]
    }))
    const trefferWilson = wilson(eigenZaehlt, ps.length)
    const fremdWilson = wilson(fremdVideos, ps.length)
    const perspektiven = Object.fromEntries(ANSICHTEN.map((a) => [a, ps.filter((p) => p.ansicht === a).length]))
    const reif = reifegrad({ eigen: eigen.length > 0, videos: ps.length, personen, trefferUG: trefferWilson.untergrenze, referenz: false, praezisionUG: null, recallUG: null, perspektiven, negativVideos: negativGesamt(kennung) })
    return {
      uebung: kennung,
      name: u.name,
      eigeneRegeln: eigen,
      personen,
      videos: ps.length,
      qualitaet,
      wiederholungenReferenz: 'nicht bestimmbar (keine Wiederholungsmarken)',
      praezisionRecallF1: 'nicht bestimmbar (keine Wiederholungsmarken)',
      satztrefferquote: 'nicht bestimmbar (keine Wiederholungsmarken)',
      videoEigenZaehlt: eigen.length ? { ...trefferWilson } : null,
      videoEigenUebersehen: eigen.length ? ps.length - eigenZaehlt : null,
      eigeneWiederholungen: eigen.length ? eigenWdh : null,
      videoFremdZaehlt: fremdWilson,
      fremdeWiederholungen: fremdWdh,
      nachAnsicht: ansichten,
      topVerwechslungen,
      fehlerursachenUebersehen: ursachen,
      reifegrad: reif.stufe,
      reifegradBegruendung: reif.begruendung,
    }
  })
  return zeilen
}

/** Trizeps-Analyse (Auftrag B): je Video Merkmale und Regelzählungen, anonym nummeriert. */
export function trizepsAnalyse(proben, gruppe) {
  const ps = proben.filter((p) => p.uebung === 'tricep' && (!gruppe || gruppe.includes(p.gruppe)))
  const videos = ps.map((p, i) => {
    const gezaehlt = Object.entries(p.jeRegel).filter(([, v]) => v.n >= 1).map(([R, v]) => ({ regel: R, wiederholungen: v.n, art: paarArt('tricep', R), ansichtRegel: REGEL_ANSICHT[R] }))
    return {
      nr: i + 1,
      gruppe: p.gruppe,
      qualitaet: p.qualitaet,
      ansichtLabel: p.ansicht,
      ansichtSchaetzung: p.sichtMehrheit,
      anteilUnklar: p.sichtAnteile.unclear,
      fehlzaehlung: gezaehlt.length > 0,
      regeln: gezaehlt,
      romMedianGrad: Object.values(p.jeRegel).filter((v) => v.n >= 1).map((v) => v.romMedian).filter((x) => x != null)[0] ?? null,
      kurzeWdh: Object.values(p.jeRegel).reduce((s, v) => s + v.kurz, 0),
      zyklenGesamt: Object.values(p.jeRegel).reduce((s, v) => s + v.zyklen, 0),
    }
  })
  const fehl = videos.filter((v) => v.fehlzaehlung)
  const ohne = videos.filter((v) => !v.fehlzaehlung)
  const mittel = (xs) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 1000) / 1000 : null)
  return {
    videos: videos.length,
    fehlzaehlungVideos: fehl.length,
    wilson: wilson(fehl.length, videos.length),
    mittlererAnteilUnklar: { mitFehlzaehlung: mittel(fehl.map((v) => v.anteilUnklar)), ohneFehlzaehlung: mittel(ohne.map((v) => v.anteilUnklar)) },
    regelHaeufigkeit: Object.fromEntries(Object.entries(videos.flatMap((v) => v.regeln).reduce((m, r) => ((m[r.regel] = (m[r.regel] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1])),
    je: videos,
  }
}
