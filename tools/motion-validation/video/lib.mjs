/**
 * Videowerkzeuge R13-V – gemeinsame Hilfen: Pfade, Sperren, ffprobe/ffmpeg,
 * Ergebnisse des produktiven Laufs, Bildzeichnung über Python/OpenCV.
 *
 * DATENORT: Alle Ausgaben liegen außerhalb des Repositorys:
 *   /home/user/kydon-daten/_video/   Bilder, Bögen, Pläne
 *   /home/user/kydon-daten/_blind/   blinde Bildpakete
 * `ausgabePfad()` verweigert jeden Pfad außerhalb dieser Bereiche.
 *
 * SPERRE: Videos der Testgruppe (oder ohne bekannte Gruppe) werden nicht
 * geöffnet, nicht extrahiert, nicht gehasht (`pruefeFreigabe`).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const HIER = path.dirname(fileURLToPath(import.meta.url))
export const DATEN = process.env.KYDON_DATEN ?? '/home/user/kydon-daten'
export const VIDEO_AUS = path.join(DATEN, '_video')
export const BLIND = path.join(DATEN, '_blind')
export const ERGEBNISSE = path.join(DATEN, '_ergebnisse')
export const MANIFESTE = path.join(DATEN, '_manifeste')
export const ANNOTATIONEN = path.join(DATEN, '_annotationen')
/** Python mit OpenCV und numpy (venv von R13-W; sonst eigene venv von R13-V). */
export const PYTHON = [process.env.KYDON_PYTHON, path.join(DATEN, '_venv/bin/python'), path.join(DATEN, '_venv-v/bin/python'), '/home/user/kydon-daten/_venv/bin/python', '/home/user/kydon-daten/_venv-v/bin/python'].find((p) => p && existsSync(p)) ?? 'python3'

const ERLAUBT = [VIDEO_AUS, BLIND, ANNOTATIONEN]

/** Ausgabepfad prüfen: nur unter den lokalen Datenbereichen, nie im Repository. */
export function ausgabePfad(p) {
  const abs = path.resolve(p)
  if (!ERLAUBT.some((b) => abs === b || abs.startsWith(b + path.sep))) throw new Error(`Ausgabe außerhalb der lokalen Datenbereiche verweigert: ${abs}`)
  mkdirSync(path.dirname(abs), { recursive: true })
  return abs
}

export const leseJson = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null)
export function schreibeJson(p, obj) {
  writeFileSync(ausgabePfad(p), JSON.stringify(obj, null, 1))
  return p
}

/** Gruppen, die nie geöffnet werden dürfen (offizielle Testgruppe, Unbekanntes). */
export const GESPERRT = new Set(['test', 'unbekannt'])

/** Manifest-Eintrag zu einer Kennung (id16, sha256 oder Dateiname ohne Endung). */
export function findeEintrag(kennung, datensatz = 'mydeadlift') {
  const m = leseJson(path.join(MANIFESTE, `${datensatz}.json`))
  if (!m) throw new Error(`Manifest ${datensatz} fehlt`)
  const e = m.eintraege.find((x) => x.id === kennung || x.sha256 === kennung || (x.sha256 && x.sha256.startsWith(kennung) && kennung.length >= 12) || path.basename(x.rel).replace(/\.[^.]+$/, '') === kennung)
  if (!e) throw new Error(`Kein Eintrag für ${kennung}`)
  return { ...e, datensatz }
}

/** Freigabe prüfen, bevor ein Video geöffnet wird. Wirft bei gesperrten Einträgen. */
export function pruefeFreigabe(eintrag) {
  if (GESPERRT.has(eintrag.gruppe ?? 'unbekannt') || eintrag.gesperrt || !eintrag.sha256) throw new Error(`Gesperrt (Gruppe ${eintrag.gruppe ?? 'unbekannt'}): wird nicht geöffnet`)
  return eintrag
}

/** Alle freigegebenen Einträge eines Datensatzes (Entwicklungsgruppe). */
export function freigegeben(datensatz = 'mydeadlift') {
  const m = leseJson(path.join(MANIFESTE, `${datensatz}.json`))
  return (m?.eintraege ?? []).filter((e) => !GESPERRT.has(e.gruppe ?? 'unbekannt') && !e.gesperrt && e.sha256).map((e) => ({ ...e, datensatz }))
}

/** Ergebnis des produktiven KYDON-Laufs zu einem Eintrag (oder null). */
export function ergebnis(eintrag) {
  return leseJson(path.join(ERGEBNISSE, eintrag.datensatz, `${eintrag.sha256}.json`))
}

/** Programm mit niedriger Priorität ausführen (viele Agenten auf 4 Kernen). */
export function lauf(cmd, args, opt = {}) {
  const r = spawnSync('nice', ['-n', '10', cmd, ...args], { maxBuffer: 512 * 1024 * 1024, encoding: opt.binaer ? 'buffer' : 'utf8', input: opt.input })
  if (r.status !== 0) throw new Error(`${cmd} fehlgeschlagen (${r.status}): ${String(r.stderr).slice(-800)}`)
  return r
}

/** Zeichenauftrag an Python/OpenCV (zeichnen.py) übergeben. */
export function zeichne(auftrag) {
  for (const a of auftrag.ausgaben ?? []) ausgabePfad(a.datei)
  const r = lauf(PYTHON, ['-I', path.join(HIER, 'zeichnen.py')], { input: JSON.stringify(auftrag) })
  return JSON.parse(r.stdout)
}

export const r2 = (x) => (x == null ? null : Math.round(x * 100) / 100)
export const r3 = (x) => (x == null ? null : Math.round(x * 1000) / 1000)

/** Kurze, nicht sprechende Ausgabekennung je Video (kein Dateiname). */
export const ausgabeKennung = (eintrag) => eintrag.sha256.slice(0, 16)
