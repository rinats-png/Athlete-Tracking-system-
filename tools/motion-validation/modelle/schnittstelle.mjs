/**
 * Austauschbare Modellschnittstelle des Prüfstands (R13.20-H, Ergänzung R13.21 P1) — NUR Prüfstand.
 *
 * Jedes Posenmodell liefert seine eigene Ausgabe (MediaPipe 33 Punkte normiert, MoveNet 17 × (y, x, Wert)
 * im Ausschnitt, RTMPose 26 Punkte in Pixeln mit Wert). Der produktive Zähler kennt nur die 33
 * MediaPipe-Punkte mit Sichtbarkeit. Diese Datei ist die EINE Stelle, an der eine Modellausgabe in
 * «App-Punkte» übersetzt wird:
 *
 *   adapter(id).nachApp(rohausgabe, { breite, hoehe, ausschnitt? }) → 33 × [x, y, z, sichtbarkeit, anwesenheit]
 *   sichtbarkeit(punkte, 'mp' | 'roh' | 'schwelle')                  → Punkte für den Zähler
 *
 * Ein neues Modell braucht nur einen Eintrag in `katalog.json` (Rechte, Dateien) und hier einen Adapter
 * (Schema + Umrechnung). Zähler, Hybride und Bericht bleiben unverändert. Die Zuordnung ist dieselbe wie
 * in `altpose/punktzuordnung.py` (R13-X1); ein Prüffall vergleicht beide Umsetzungen Punkt für Punkt.
 *
 * Rein (kein DOM, kein Netz, kein Dateisystem): läuft in Node (Prüffälle) und auf der Geräteseite
 * (`geraet/`). Nichts davon gelangt in die ausgelieferte App (`src/` importiert nichts aus tools/).
 */

/** MediaPipe-Pose-33: Index → Name (Modellkarte MediaPipe Pose Landmarker). */
export const MP33 = [
  'nose', 'left_eye_inner', 'left_eye', 'left_eye_outer', 'right_eye_inner', 'right_eye', 'right_eye_outer',
  'left_ear', 'right_ear', 'mouth_left', 'mouth_right', 'left_shoulder', 'right_shoulder', 'left_elbow',
  'right_elbow', 'left_wrist', 'right_wrist', 'left_pinky', 'right_pinky', 'left_index', 'right_index',
  'left_thumb', 'right_thumb', 'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle', 'right_ankle',
  'left_heel', 'right_heel', 'left_foot_index', 'right_foot_index',
]

/** Halpe-26; die ersten 17 Punkte sind COCO-17. */
export const HALPE26 = [
  'nose', 'left_eye', 'right_eye', 'left_ear', 'right_ear', 'left_shoulder', 'right_shoulder', 'left_elbow',
  'right_elbow', 'left_wrist', 'right_wrist', 'left_hip', 'right_hip', 'left_knee', 'right_knee', 'left_ankle',
  'right_ankle', 'head', 'neck', 'hip', 'left_big_toe', 'right_big_toe', 'left_small_toe', 'right_small_toe',
  'left_heel', 'right_heel',
]
export const COCO17 = HALPE26.slice(0, 17)

/** MediaPipe-Index → [Quellname, Art] — identisch mit `altpose/punktzuordnung.py` ZUORDNUNG. */
export const ZUORDNUNG = {
  0: ['nose', 'gleich'],
  2: ['left_eye', 'gleich'],
  5: ['right_eye', 'gleich'],
  7: ['left_ear', 'naeherung'],
  8: ['right_ear', 'naeherung'],
  11: ['left_shoulder', 'gleich'],
  12: ['right_shoulder', 'gleich'],
  13: ['left_elbow', 'gleich'],
  14: ['right_elbow', 'gleich'],
  15: ['left_wrist', 'gleich'],
  16: ['right_wrist', 'gleich'],
  23: ['left_hip', 'naeherung'],
  24: ['right_hip', 'naeherung'],
  25: ['left_knee', 'gleich'],
  26: ['right_knee', 'gleich'],
  27: ['left_ankle', 'gleich'],
  28: ['right_ankle', 'gleich'],
  29: ['left_heel', 'gleich'],
  30: ['right_heel', 'gleich'],
  31: ['left_big_toe', 'naeherung'],
  32: ['right_big_toe', 'naeherung'],
}

/** Schwelle der Variante «schwelle» (vor dem Lauf festgelegt, wie R13-X1 und zaehlen.mjs). */
export const SCHWELLE = 0.3

const begrenzt = (v) => Math.max(0, Math.min(1, v))

/**
 * Fremdschema → 33 Punkte. `kp`: K × [x, y] in Pixeln, `sc`: K Werte. Nicht abgebildete Plätze bleiben
 * leer (x = y = 0, Sichtbarkeit 0) → der Zähler behandelt sie als «nicht erkannt».
 */
export function nachMp33(kp, sc, breite, hoehe, schema) {
  const namen = schema === 'halpe26' ? HALPE26 : COCO17
  const idx = new Map(namen.map((n, i) => [n, i]))
  const aus = Array.from({ length: 33 }, () => [0, 0, 0, 0, 0])
  for (const [mp, [name]] of Object.entries(ZUORDNUNG)) {
    const i = idx.get(name)
    if (i === undefined) continue
    const v = begrenzt(Number(sc[i]))
    aus[Number(mp)] = [kp[i][0] / breite, kp[i][1] / hoehe, 0, v, v]
  }
  return aus
}

/**
 * Konfidenz → Sichtbarkeit (die App verwirft Punkte unter 0,5):
 *   mp        unverändert (MediaPipe-Sichtbarkeit)
 *   roh       Sichtbarkeit = Wert
 *   schwelle  Wert ≥ 0,3 → 1, sonst 0 (R13-X1, vor dem Lauf festgelegt)
 *   skaliert  min(1, 0,5 · Wert / 0,3): reihenfolgeerhaltend, Grenze 0,5 genau bei Wert 0,3 – Vorschlag
 *             R13.21-C §5 (`konfidenz/varianten.mjs` ABBILDUNG.skaliert(0,3)), hier unverändert übernommen
 */
export const ABBILDUNG = {
  roh: (v) => begrenzt(v),
  schwelle: (v) => (v >= SCHWELLE ? 1 : 0),
  skaliert: (v) => begrenzt((0.5 * v) / SCHWELLE),
}

export function sichtbarkeit(punkte, art) {
  if (!punkte || art === 'mp') return punkte
  const f = ABBILDUNG[art]
  if (!f) throw new Error(`Unbekannte Sichtbarkeitsvariante «${art}»`)
  return punkte.map(([x, y, z, v]) => {
    const s = f(v)
    return [x, y, z, s, s]
  })
}

/**
 * Adapter je Ausgabeform. `nachApp` nimmt genau das, was die jeweilige Laufzeit liefert:
 *   mp33     : 33 × {x, y, z, visibility, presence} (Tasks-Ergebnis) oder 33 × [x, y, z, v, p]
 *   movenet  : 17 × [y, x, Wert] normiert auf den quadratischen Ausschnitt `ausschnitt = [x0, y0, seite]` (Pixel)
 *   topdown17: { kp: 17 × [x, y] Pixel im Bild, sc: 17 Werte } (LiteHRNet nach Rückrechnung aus dem Kasten)
 *   rtmpose  : { kp: 26 × [x, y] Pixel, sc: 26 Werte } (rtmlib / ORT-Ausgabe nach SimCC-Dekodierung)
 */
const FORMEN = {
  mp33: {
    schema: 'mp33',
    sichtbarkeit: 'mp',
    nachApp(roh) {
      if (!roh) return null
      return roh.map((p) => (Array.isArray(p) ? [...p] : [p.x, p.y, p.z ?? 0, p.visibility ?? 0, p.presence ?? p.visibility ?? 0]))
    },
  },
  movenet: {
    schema: 'coco17',
    sichtbarkeit: 'schwelle',
    nachApp(roh, { breite, hoehe, ausschnitt }) {
      if (!roh) return null
      const [x0, y0, s] = ausschnitt ?? voll(breite, hoehe)
      const kp = roh.map(([y, x]) => [x0 + x * s, y0 + y * s])
      return nachMp33(kp, roh.map((r) => r[2]), breite, hoehe, 'coco17')
    },
  },
  topdown17: {
    schema: 'coco17',
    sichtbarkeit: 'schwelle',
    nachApp(roh, { breite, hoehe }) {
      if (!roh) return null
      return nachMp33(roh.kp, roh.sc, breite, hoehe, 'coco17')
    },
  },
  rtmpose: {
    schema: 'halpe26',
    sichtbarkeit: 'schwelle',
    nachApp(roh, { breite, hoehe }) {
      if (!roh) return null
      return nachMp33(roh.kp, roh.sc, breite, hoehe, 'halpe26')
    },
  },
}

/** Ganzes Bild als Quadrat (gepolstert) — wie `voll_quadrat` in erkennen.py. */
export function voll(breite, hoehe) {
  const s = Math.max(breite, hoehe)
  return [(breite - s) / 2, (hoehe - s) / 2, s]
}

/** Katalog-Id → Ausgabeform. Nur Modelle mit zulässiger Ausführung (Katalog «ausgefuehrt»). */
export const ADAPTER = {
  'mediapipe-lite': 'mp33',
  'mediapipe-full': 'mp33',
  'mediapipe-heavy': 'mp33',
  'movenet-lightning': 'movenet',
  'movenet-thunder': 'movenet',
  'litehrnet-18-coco': 'topdown17',
  'rtmpose-t-halpe26': 'rtmpose',
  'rtmpose-s-halpe26': 'rtmpose',
  'rtmpose-m-halpe26': 'rtmpose',
}

/** Adapter eines Modells; unbekannt → Fehler (kein stiller Rückfall auf ein anderes Schema). */
export function adapter(id) {
  const form = ADAPTER[id]
  if (!form) throw new Error(`Kein Adapter für Modell «${id}»`)
  return { id, form, ...FORMEN[form] }
}

/** Ein Bild der Modellausgabe → Bild im Benchmark-Format (wie `ergebnis.bilder[]`), Sichtbarkeit nach Wahl. */
export function appBild(id, roh, { ms, breite, hoehe, ausschnitt, art, procMs = null }) {
  const a = adapter(id)
  const raw = sichtbarkeit(a.nachApp(roh, { breite, hoehe, ausschnitt }), art ?? a.sichtbarkeit)
  return { ms, ausgelassen: false, raw, welt: null, aspect: breite / hoehe, luma: null, procMs }
}

/**
 * Prüft einen Katalog gegen die Adapter: jedes ausgeführte Modell braucht einen Adapter, und kein
 * Adapter darf auf ein nur dokumentiertes Modell zeigen (sonst liefe ein Modell ohne geklärte Nutzung).
 */
export function pruefeKatalog(katalog) {
  const fehler = []
  const nachId = new Map(katalog.modelle.map((m) => [m.id, m]))
  for (const m of katalog.modelle) {
    if (m.status === 'ausgefuehrt' && !ADAPTER[m.id]) fehler.push(`${m.id}: ausgeführt, aber ohne Adapter`)
  }
  for (const id of Object.keys(ADAPTER)) {
    const m = nachId.get(id)
    if (!m) fehler.push(`${id}: Adapter ohne Katalogeintrag`)
    else if (m.status !== 'ausgefuehrt') fehler.push(`${id}: Adapter für nur dokumentiertes Modell`)
    else if (FORMEN[ADAPTER[id]].schema !== m.schema) fehler.push(`${id}: Schema ${m.schema} ≠ Adapter ${FORMEN[ADAPTER[id]].schema}`)
  }
  return fehler
}
