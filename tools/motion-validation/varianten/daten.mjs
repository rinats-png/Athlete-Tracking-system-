/**
 * Daten für R13.20-K, nur aus Zwischenspeichern (keine neue Posenerkennung):
 *
 * - MyDeadlift, NUR Entwicklungsgruppe (Manifest `gruppe === 'entwicklung'`,
 *   geprüft, BEVOR eine Datei geöffnet wird). Die Testgruppe (S04, S07) wird
 *   weder geöffnet noch gelesen; ihre Einträge im Manifest liefern nur Pfad
 *   und Gruppe.
 *   · MediaPipe-Punkte (R13-P):       _ergebnisse/mydeadlift/<sha>.json
 *   · RTMPose-m Halpe-26 (R13-X1):    _ergebnisse/mydeadlift/altpose/rtmpose-m-halpe26/<sha>.json
 *     zwei Sichtbarkeitsvarianten wie `altpose/zaehlen.mjs`: roh (Konfidenz)
 *     und schwelle (Konfidenz ≥ 0,3 → 1, sonst 0).
 * - Ermüdungs-Kniebeugen (R13-B): über `referenz/projektion.mjs`, Gruppen
 *   aus `referenz/split-m.json`; die Testgruppe nur mit Freigabe (`testFreigabe`).
 *
 * Datensatzlabels (GB/LLK/PB) werden nur zur Aufschlüsselung gelesen, nie
 * an ein Verfahren gegeben.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

export const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten'
export const ERGEBNIS = path.join(DATEN, '_ergebnisse')
export const AUSGABE = path.join(ERGEBNIS, 'r13-20k')
export const ALT_MODELL = 'rtmpose-m-halpe26'

/** Entwicklungsvideos aus dem Manifest — Testeinträge werden hier verworfen, bevor irgendetwas geöffnet wird. */
export function entwicklungsvideos() {
  const m = JSON.parse(readFileSync(path.join(DATEN, '_manifeste', 'mydeadlift.json'), 'utf8'))
  const out = m.eintraege
    .filter((e) => e.gruppe === 'entwicklung')
    .map((e) => ({ sha: e.sha256, id: e.sha256.slice(0, 16), person: e.person, kategorie: e.labels?.kategorie ?? null, wiederholungen: e.referenz?.wiederholungen ?? 1, rel: e.rel }))
  // Doppelte Absicherung: gesperrte Personen nie.
  for (const v of out) if (['S04', 'S07'].includes(v.person)) throw new Error('Testperson in der Entwicklungsliste')
  return out.sort((a, b) => (a.person + a.rel < b.person + b.rel ? -1 : 1))
}

/** Aufnahme- und Wiederholungsnummer aus dem relativen Pfad (…_S01_R03.mp4); nur Ordnung, kein Inhalt. */
export function aufnahmeNummer(rel) {
  const m = /_R(\d+)\./.exec(rel)
  return m ? Number(m[1]) : null
}

const punkt = ([x, y, z, v]) => ({ x, y, z, visibility: v })

/** MediaPipe-Punktfolge eines Entwicklungsvideos (Rohpunkte mit z; der Zähler nimmt nur x, y, Sichtbarkeit). */
export function ladeMediapipe(sha) {
  const f = path.join(ERGEBNIS, 'mydeadlift', `${sha}.json`)
  if (!existsSync(f)) return null
  const d = JSON.parse(readFileSync(f, 'utf8'))
  const bilder = d.ergebnis.bilder.filter((b) => !b.ausgelassen)
  return {
    quelle: 'mediapipe',
    aspect: bilder[0]?.aspect ?? 1,
    bilder: bilder.map((b) => ({ t: b.ms / 1000, punkte: b.raw ? b.raw.map(punkt) : null })),
    procMs: bilder.map((b) => b.procMs).filter((x) => typeof x === 'number'),
    app: d.ergebnis.auswertung?.regeln ?? null,
    erstellt: d.erstellt,
  }
}

/** RTMPose-Punktfolge (Halpe-26 auf MediaPipe-33 abgebildet), Sichtbarkeit «roh» oder «schwelle». */
export function ladeRtmpose(sha, art = 'schwelle') {
  const f = path.join(ERGEBNIS, 'mydeadlift', 'altpose', ALT_MODELL, `${sha}.json`)
  if (!existsSync(f)) return null
  const d = JSON.parse(readFileSync(f, 'utf8'))
  const bilder = d.ergebnis.bilder.filter((b) => !b.ausgelassen)
  const sicht = (v) => (art === 'schwelle' ? (v >= 0.3 ? 1 : 0) : Math.max(0, Math.min(1, v)))
  return {
    quelle: `rtmpose-${art}`,
    aspect: bilder[0]?.aspect ?? 1,
    bilder: bilder.map((b) => ({ t: b.ms / 1000, punkte: b.raw ? b.raw.map(([x, y, , v]) => ({ x, y, visibility: sicht(v) })) : null })),
    konfidenz: bilder.map((b) => (b.raw ? b.raw.map((p) => p[3]) : null)),
    procMs: bilder.map((b) => b.procMs).filter((x) => typeof x === 'number'),
    erstellt: d.erstellt,
  }
}

/** Gespeicherte Zählung von R13-X1 (Browser-Lauf) zum Gleichheitsabgleich. */
export function ladeAltZaehlung(sha) {
  const f = path.join(ERGEBNIS, 'mydeadlift', 'altpose', ALT_MODELL, 'zaehlung', `${sha}.json`)
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null
}

// --- Ermüdungs-Kniebeugen -------------------------------------------------------------------------

export const M_QUELLE = path.join(ERGEBNIS, 'r13b', 'M', 'vorbereitet')

export function mSplit() {
  return JSON.parse(readFileSync(new URL('../referenz/split-m.json', import.meta.url), 'utf8'))
}

/**
 * Satz-Ids einer Gruppe der Ermüdungs-Kniebeugen. Die Testgruppe nur mit
 * `testFreigabe` (einmalige Endprüfung, Hash-Sperre in `ermuedung.mjs`).
 */
export function mSaetze(gruppe, { testFreigabe = false } = {}) {
  if (gruppe === 'test' && !testFreigabe) throw new Error('Testgruppe der Ermüdungs-Kniebeugen gesperrt (nur Endprüfung mit Freigabe)')
  const personen = mSplit()[gruppe]
  if (!personen) throw new Error(`Gruppe ${gruppe} unbekannt`)
  // Wie m_auswerten.mjs: Person aus dem Dateinamen, Auswahl VOR dem Öffnen.
  return readdirSync(M_QUELLE)
    .filter((f) => f.endsWith('.json') && !f.includes('.hjc'))
    .map((f) => f.slice(0, -5))
    .filter((id) => personen.includes(id.split('_')[0]))
    .sort()
}

/** Einen vorbereiteten Satz laden (Metadaten, Marker als Float32, Hüftzentren). */
export function mLadeSatz(id) {
  const meta = JSON.parse(readFileSync(path.join(M_QUELLE, `${id}.json`), 'utf8'))
  const buf = readFileSync(path.join(M_QUELLE, `${id}.f32`))
  const roh = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4)
  const hb = readFileSync(path.join(M_QUELLE, `${id}.hjc.f32`))
  const hjc = new Float32Array(hb.buffer, hb.byteOffset, hb.length / 4)
  return { meta, roh, hjc }
}
