/**
 * Videowerkzeuge R13-V: Einzelbilder, Kontaktbögen (roh und Skelett getrennt),
 * Abschnitte, Zoom, Overlay aus den Ergebnis-JSONs des produktiven Laufs,
 * Vergleich mit den Datensatzwinkeln und automatische Fehlerbilder.
 *
 * Alle Funktionen öffnen ein Video erst nach `pruefeFreigabe` (Testgruppe
 * gesperrt) und schreiben nur unter /home/user/kydon-daten/_video.
 */
import path from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { ausgabeKennung, ausgabePfad, ergebnis, pruefeFreigabe, r2, r3, schreibeJson, VIDEO_AUS, zeichne } from './lib.mjs'
import { meta } from './meta.mjs'

/** Punkte der gemessenen Seite (MediaPipe-Indizes). seite 1 = rechts, sonst links. */
export const GELENKE = (seite) => (seite === 1 ? { schulter: 12, huefte: 24, knie: 26, sprung: 28 } : { schulter: 11, huefte: 23, knie: 25, sprung: 27 })

/**
 * Bildweise Sicht des produktiven Laufs auf ein Video: je Videobild (Index der
 * Dekodierung) die Punkte, Winkel der Regel und der abgeleitete Zählerzustand.
 * Zuordnung über den Zeitstempel (nächstes Ergebnisbild, höchstens ½ Bild entfernt).
 */
export function kydonSicht(eintrag, m, regelName = 'deadlift') {
  const e = ergebnis(eintrag)
  if (!e?.ergebnis) return null
  const bilder = e.ergebnis.bilder
  const regel = e.ergebnis.auswertung.regeln.find((r) => r.regel === regelName) ?? e.ergebnis.auswertung.regeln[0]
  const reps = regel.summary.reps ?? []
  const verworfen = regel.summary.skipped ?? []
  const halb = (m.abstandMedian ?? 1 / 30) / 2 + 1e-6
  const zuordnung = []
  let k = 0
  for (let j = 0; j < m.zeiten.length; j++) {
    const t = m.zeiten[j]
    while (k + 1 < bilder.length && Math.abs(bilder[k + 1].ms / 1000 - t) <= Math.abs(bilder[k].ms / 1000 - t)) k++
    zuordnung.push(bilder.length && Math.abs(bilder[k].ms / 1000 - t) <= halb ? k : null)
  }
  const zustand = (t) => {
    for (const r of reps) {
      if (t >= r.startT - 1e-6 && t <= r.endT + 1e-6) {
        const ph = (r.phases ?? []).find((p) => t >= p.startT - 1e-6 && t <= p.endT + 1e-6)
        return `Wdh ${r.index} ${ph?.kind === 'concentric' ? 'konz' : ph?.kind === 'eccentric' ? 'exz' : 'in Wdh'}`
      }
    }
    for (const s of verworfen) if (t >= s.startT - 1e-6 && t <= s.endT + 1e-6) return `verworfen (${s.assessment?.verdict ?? '?'}:${s.assessment?.reason ?? '?'})`
    return 'ausserhalb'
  }
  const proBild = zuordnung.map((k2, j) => {
    if (k2 == null) return { bild: j, t: m.zeiten[j], vorhanden: false }
    const b = bilder[k2]
    const rb = regel.bilder[k2] ?? {}
    const sicht = b.raw ? b.raw.reduce((s, p) => s + p[3], 0) / b.raw.length : null
    return {
      bild: j,
      t: m.zeiten[j],
      ergebnisBild: k2,
      vorhanden: true,
      punkte: b.raw ? b.raw.map((p) => [p[0], p[1], p[3]]) : null,
      sichtbarkeit: r3(sicht),
      hueft: r2(rb.hueft),
      knie: r2(rb.knie),
      rumpf: r2(rb.rumpf),
      seite: rb.seite ?? null,
      ansicht: rb.ansicht ?? null,
      ansichtPasst: rb.ansichtPasst ?? null,
      fehlend: rb.fehlend ?? [],
      zustand: zustand(m.zeiten[j]),
      // Weitere Felder, die der Lauf künftig je Bild liefert (z. B. Zählerzustände), unverändert durchreichen.
      zusatz: Object.fromEntries(Object.entries(rb).filter(([kk]) => !['hueft', 'knie', 'rumpf', 'seite', 'ansicht', 'ansichtPasst', 'fehlend'].includes(kk))),
    }
  })
  return { regel: regel.regel, reps, verworfen, ereignisse: regel.ereignisse ?? [], nachzaehlung: regel.nachzaehlung, proBild, qualitaet: regel.summary.quality, ergebnisMeta: e.ergebnis.meta }
}

/** Kachelbeschreibung für ein Bild: Text immer, Skelett und Winkel nur auf Wunsch. */
export function kachelFuer(m, j, { sicht = null, skelett = false, zusatzText = [], zoom = null, rahmen = null } = {}) {
  const t = m.zeiten[j]
  const kachel = { bild: j, text: [`#${j}  t=${t.toFixed(3)} s`, ...zusatzText], zoom, rahmen }
  if (skelett && sicht) {
    const b = sicht.proBild[j]
    if (b?.vorhanden && b.punkte) {
      const g = GELENKE(b.seite)
      kachel.punkte = b.punkte
      kachel.winkel = [
        { name: 'H', wert: b.hueft, gelenk: [g.schulter, g.huefte, g.knie] },
        { name: 'K', wert: b.knie, gelenk: [g.huefte, g.knie, g.sprung] },
      ]
      kachel.text.push(`${b.zustand}`, `vis ${b.sichtbarkeit ?? '-'} ${b.ansicht ?? ''}${b.fehlend?.length ? ' fehlt:' + b.fehlend.join(',') : ''}`)
    } else kachel.text.push('kein KYDON-Bild')
  }
  return kachel
}

/** Bilder auf Bögen zu je `proBogen` Kacheln verteilen. */
export function boegen(dateiMuster, kacheln, { proBogen = 12, spalten = 4, breite = 1024 } = {}) {
  const aus = []
  for (let i = 0; i < kacheln.length; i += proBogen) aus.push({ datei: dateiMuster.replace('{n}', String(i / proBogen + 1).padStart(2, '0')), art: 'bogen', spalten, breite, kacheln: kacheln.slice(i, i + proBogen) })
  return aus
}

export function ordnerFuer(eintrag) {
  return path.join(VIDEO_AUS, eintrag.datensatz, ausgabeKennung(eintrag))
}

/** Einzelbilder an Bildnummern oder Zeitpunkten (nächstes echtes Bild, nichts interpoliert). */
export function frames(eintrag, { bilder = [], zeiten = [], skelett = false, breite = 480 } = {}) {
  pruefeFreigabe(eintrag)
  const m = meta(eintrag.datei)
  const idx = [...new Set([...bilder.map(Number), ...zeiten.map((t) => naechstesBild(m, Number(t)))])].filter((i) => i >= 0 && i < m.bilder).sort((a, b) => a - b)
  const sicht = skelett ? kydonSicht(eintrag, m) : null
  const ziel = path.join(ordnerFuer(eintrag), 'bilder', `${skelett ? 'skelett' : 'roh'}-{bild}.jpg`)
  const r = zeichne({ video: eintrag.datei, ausgaben: [{ datei: ziel, art: 'einzel', breite, kacheln: idx.map((j) => kachelFuer(m, j, { sicht, skelett })) }] })
  return { bilder: idx.map((j) => ({ bild: j, t: m.zeiten[j] })), dateien: r.ausgaben.map((a) => a.datei) }
}

export function naechstesBild(m, t) {
  let best = 0
  m.zeiten.forEach((z, i) => { if (Math.abs(z - t) < Math.abs(m.zeiten[best] - t)) best = i })
  return best
}

/** Zeitlich sortierter Kontaktbogen: roh und (falls Ergebnis vorhanden) Skelett getrennt. */
export function kontaktbogen(eintrag, { von = 0, bis = null, anzahl = 12, bilder = null, proBogen = 12, spalten = 4, breite = 1024, name = 'bogen', zoom = null, skelett = true } = {}) {
  pruefeFreigabe(eintrag)
  const m = meta(eintrag.datei)
  const a = Math.max(0, von)
  const b = Math.min(m.bilder - 1, bis ?? m.bilder - 1)
  const idx = bilder ?? gleichmaessig(a, b, anzahl)
  const sicht = skelett ? kydonSicht(eintrag, m) : null
  const ordner = ordnerFuer(eintrag)
  const ausgaben = [...boegen(path.join(ordner, `${name}-roh-{n}.jpg`), idx.map((j) => kachelFuer(m, j, { zoom })), { proBogen, spalten, breite })]
  if (sicht) ausgaben.push(...boegen(path.join(ordner, `${name}-skelett-{n}.jpg`), idx.map((j) => kachelFuer(m, j, { sicht, skelett: true, zoom })), { proBogen, spalten, breite }))
  const r = zeichne({ video: eintrag.datei, ausgaben })
  return { bilder: idx, dateien: r.ausgaben }
}

export function gleichmaessig(a, b, n) {
  if (n <= 1 || b <= a) return [a]
  const aus = new Set()
  for (let i = 0; i < n; i++) aus.add(Math.round(a + ((b - a) * i) / (n - 1)))
  return [...aus]
}

/** Abschnitt in voller Bildrate (alle echten Bilder zwischen zwei Zeitpunkten). */
export function abschnitt(eintrag, { vonS, bisS, schritt = 1, ...rest }) {
  pruefeFreigabe(eintrag)
  const m = meta(eintrag.datei)
  const idx = m.zeiten.map((t, i) => (t >= vonS - 1e-6 && t <= bisS + 1e-6 ? i : null)).filter((i) => i != null).filter((_, k) => k % schritt === 0)
  return kontaktbogen(eintrag, { bilder: idx, name: `abschnitt-${vonS}-${bisS}`, ...rest })
}

/** Vergrößerter Ausschnitt um die Gelenke der Regel (aus den KYDON-Punkten) oder ein fester Ausschnitt. */
export function zoom(eintrag, { bilder, rand = 0.08, ausschnitt = null, ...rest }) {
  pruefeFreigabe(eintrag)
  const m = meta(eintrag.datei)
  let z = ausschnitt
  if (!z) {
    const sicht = kydonSicht(eintrag, m)
    const xs = []
    const ys = []
    for (const j of bilder) {
      const b = sicht?.proBild[j]
      if (!b?.punkte) continue
      for (const i of [11, 12, 23, 24, 25, 26, 27, 28]) if (b.punkte[i][2] >= 0.5) { xs.push(b.punkte[i][0]); ys.push(b.punkte[i][1]) }
    }
    z = xs.length ? [Math.min(...xs) - rand, Math.min(...ys) - rand, Math.max(...xs) + rand, Math.max(...ys) + rand] : [0, 0, 1, 1]
  }
  return kontaktbogen(eintrag, { bilder, zoom: z, name: 'zoom', ...rest })
}

/** Overlay: Skelett und Winkel aus dem Ergebnis-JSON in Einzelbilder einzeichnen. */
export function overlay(eintrag, { bilder, breite = 480 }) {
  return frames(eintrag, { bilder, skelett: true, breite })
}

// ---------------------------------------------------------------------------
// Vergleich mit den mitgelieferten Datensatzwinkeln (MyDeadlift-CSV).
// ACHTUNG: Die CSV-Winkel stammen selbst aus MediaPipe Pose («MediaPipe aus
// Datensatz») – das ist ein Vergleich zweier Kameraverfahren, keine Referenz.
// ---------------------------------------------------------------------------

let csvCache = null
export function csvWinkel(name, csvDatei = '/home/user/kydon-daten/B-mydeadlift/raw/Extracted_keypoints.csv') {
  if (!csvCache) {
    csvCache = new Map()
    if (!existsSync(csvDatei)) return null
    const zeilen = readFileSync(csvDatei, 'utf8').trim().split(/\r?\n/)
    const kopf = zeilen[0].split(';').map((s) => s.trim())
    const ix = (n) => kopf.indexOf(n)
    const zahl = (s) => (s == null || s === '' ? null : Number(String(s).replace(',', '.')))
    for (const z of zeilen.slice(1)) {
      const f = z.split(';')
      const split = String(f[ix('Split')]).toLowerCase()
      if (!split.startsWith('train')) continue // Testgruppe wird nicht gelesen
      const v = String(f[ix('Video')]).replace(/\.[^.]+$/, '')
      const liste = csvCache.get(v) ?? []
      liste.push({ bild: Number(f[ix('Frame')]), label: f[ix('Label')], knie: zahl(f[ix('Sudut_Lutut')]), huefte: zahl(f[ix('Sudut_Pinggul')]), ruecken: zahl(f[ix('Sudut_Punggung_Vertikal')]) })
      csvCache.set(v, liste)
    }
  }
  return csvCache.get(name) ?? null
}

export const videoName = (eintrag) => path.basename(eintrag.rel).replace(/\.[^.]+$/, '')

/** Bildweiser Vergleich KYDON ↔ Datensatzwinkel; Ergebnis als JSON unter _video. */
export function vergleich(eintrag, { schwelle = 15 } = {}) {
  pruefeFreigabe(eintrag)
  const m = meta(eintrag.datei)
  const sicht = kydonSicht(eintrag, m)
  const csv = csvWinkel(videoName(eintrag))
  if (!sicht || !csv) return { fehler: !sicht ? 'kein KYDON-Ergebnis' : 'keine Datensatzwinkel' }
  const proBild = new Map(csv.map((z) => [z.bild, z]))
  const zeilen = sicht.proBild.map((b) => {
    const z = proBild.get(b.bild + 1) // CSV zählt ab 1 in Dekodierreihenfolge
    return {
      bild: b.bild,
      t: b.t,
      kydon: { huefte: b.hueft, knie: b.knie, ruecken: b.rumpf == null ? null : r2(90 - b.rumpf) },
      datensatz: z ? { huefte: z.huefte, knie: z.knie, ruecken: z.ruecken } : null,
      diff: z ? { huefte: dif(b.hueft, z.huefte), knie: dif(b.knie, z.knie), ruecken: dif(b.rumpf == null ? null : 90 - b.rumpf, z.ruecken) } : null,
    }
  })
  const fass = (k) => {
    const d = zeilen.map((z) => z.diff?.[k]).filter((x) => x != null)
    const abs = d.map(Math.abs).sort((a, b) => a - b)
    return { n: d.length, bias: r2(d.reduce((s, x) => s + x, 0) / (d.length || 1)), mae: r2(abs.reduce((s, x) => s + x, 0) / (abs.length || 1)), p95: abs.length ? r2(abs[Math.floor(0.95 * (abs.length - 1))]) : null, ueberSchwelle: abs.filter((x) => x > schwelle).length }
  }
  const aus = {
    format: 'kydon.r13v.vergleich.v1',
    hinweis: 'Datensatzwinkel = MediaPipe aus Datensatz, keine Referenz. Vergleich zweier Kameraverfahren.',
    video: ausgabeKennung(eintrag),
    bilderVideo: m.bilder,
    bilderCsv: csv.length,
    bilderKydon: sicht.proBild.filter((b) => b.vorhanden).length,
    zusammenfassung: { huefte: fass('huefte'), knie: fass('knie'), ruecken: fass('ruecken') },
    zeilen,
  }
  schreibeJson(path.join(ordnerFuer(eintrag), 'vergleich.json'), aus)
  return aus
}
const dif = (a, b) => (a == null || b == null ? null : r2(a - b))

/**
 * Fehlerhafte Bilder automatisch zusammenstellen: fehlende Regelpunkte,
 * unpassende Ansicht, geringe Sichtbarkeit, Winkelsprünge, Seitenwechsel und
 * große Abweichung zu den Datensatzwinkeln. Ergebnis: Liste plus Bögen.
 */
export function fehlerbilder(eintrag, { schwelle = 15, sprung = 25, minSicht = 0.5, max = 24 } = {}) {
  pruefeFreigabe(eintrag)
  const m = meta(eintrag.datei)
  const sicht = kydonSicht(eintrag, m)
  if (!sicht) return { fehler: 'kein KYDON-Ergebnis' }
  const v = vergleich(eintrag, { schwelle })
  const funde = []
  sicht.proBild.forEach((b, j) => {
    const g = []
    if (!b.vorhanden) g.push('kein KYDON-Bild')
    else {
      if (b.fehlend?.length) g.push(`Punkte fehlen: ${b.fehlend.join(',')}`)
      if (b.ansichtPasst === false) g.push(`Ansicht ${b.ansicht}`)
      if (b.sichtbarkeit != null && b.sichtbarkeit < minSicht) g.push(`Sichtbarkeit ${b.sichtbarkeit}`)
      const vor = sicht.proBild[j - 1]
      if (vor?.hueft != null && b.hueft != null && Math.abs(b.hueft - vor.hueft) > sprung) g.push(`Hüftsprung ${r2(b.hueft - vor.hueft)}°`)
      if (vor?.seite != null && b.seite != null && vor.seite !== b.seite) g.push('Seitenwechsel')
      const d = v.zeilen?.[j]?.diff
      if (d?.huefte != null && Math.abs(d.huefte) > schwelle) g.push(`ΔHüfte ${d.huefte}°`)
      if (d?.knie != null && Math.abs(d.knie) > schwelle) g.push(`ΔKnie ${d.knie}°`)
    }
    if (g.length) funde.push({ bild: j, t: b.t, gruende: g })
  })
  const gewaehlt = funde.slice(0, max)
  let dateien = []
  if (gewaehlt.length) {
    const ordner = ordnerFuer(eintrag)
    const r = zeichne({ video: eintrag.datei, ausgaben: boegen(path.join(ordner, 'fehler-{n}.jpg'), gewaehlt.map((f) => kachelFuer(m, f.bild, { sicht, skelett: true, zusatzText: f.gruende.slice(0, 2), rahmen: 'rot' })), { proBogen: 12 }) })
    dateien = r.ausgaben
  }
  const aus = { video: ausgabeKennung(eintrag), anzahl: funde.length, funde, dateien }
  schreibeJson(path.join(ordnerFuer(eintrag), 'fehlerbilder.json'), aus)
  return aus
}

export { ausgabePfad }
