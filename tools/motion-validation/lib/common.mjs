// Gemeinsame Hilfen der Datenbeschaffung (R13-D).
// Reines Node-ESM ohne npm-Abhängigkeiten. Netz läuft über curl, weil der
// Proxy der Entwicklungsumgebung curl zuverlässig bedient und curl Range,
// Wiederholungen und Fortsetzen bereits mitbringt.

import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, statfsSync, writeFileSync, appendFileSync, renameSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const WERKZEUG_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const REPO_DIR = resolve(WERKZEUG_DIR, '..', '..')
/** Gemeinsamer Datenbereich außerhalb des Repositorys. */
export const DATEN_DIR = resolve(process.env.KYDON_DATEN ?? '/home/user/kydon-daten')
export const QUELLEN_PFAD = join(WERKZEUG_DIR, 'sources', 'quellen.json')
export const MANIFEST_REPO_DIR = join(WERKZEUG_DIR, 'manifests')
/** Höchstens so viel Platz belegt diese Beschaffung insgesamt (Bytes). */
export const BUDGET_BYTES = Number(process.env.KYDON_DATEN_BUDGET_GB ?? 35) * 1e9
/** Mindestens so viel bleibt auf dem Datenträger frei (für andere Agenten). */
export const RESERVE_BYTES = Number(process.env.KYDON_DATEN_RESERVE_GB ?? 15) * 1e9

const UA = 'kydon-motion-validation/1.0 (Forschungsdaten-Import; curl)'

export function ladeQuellen() {
  return JSON.parse(readFileSync(QUELLEN_PFAD, 'utf8'))
}

export function quelle(kennung) {
  const reg = ladeQuellen()
  const q = reg.quellen.find((x) => x.kennung === kennung || x.kurz === kennung)
  if (!q) throw new Error(`Unbekannte Quelle: ${kennung}`)
  return q
}

export function datensatzDir(q) {
  return join(DATEN_DIR, q.kennung)
}

export function ensureDir(p) {
  mkdirSync(p, { recursive: true })
  return p
}

export function zeit() {
  return new Date().toISOString()
}

/** Fehler- und Ereignisprotokoll je Datensatz (lokal, nicht im Repo). */
export function protokoll(q, stufe, text) {
  const dir = ensureDir(datensatzDir(q))
  appendFileSync(join(dir, 'protokoll.log'), `${zeit()}\t${stufe}\t${text}\n`)
  const ziel = stufe === 'FEHLER' ? process.stderr : process.stdout
  ziel.write(`[${q.kurz ?? q.kennung}] ${stufe}: ${text}\n`)
}

// Abrufschutz für Metadaten-APIs (Betreiberentscheid docs/r13/entscheidungen-api-recherche.md):
// eindeutiger User-Agent ohne Kontaktdaten; curl wiederholt bei 408/429/5xx mit exponentieller
// Wartezeit und beachtet «Retry-After» (keine feste --retry-delay, die beides abschalten würde);
// höchstens ein Abruf je Host und Sekunde; gleiche URLs werden je Lauf nur einmal abgerufen.
const ABRUF_CACHE = new Map()
const LETZTER_ABRUF = new Map()
const MIN_ABSTAND_MS = Number(process.env.KYDON_API_ABSTAND_MS ?? 1000)

async function hoeflichWarten(url) {
  let host = ''
  try { host = new URL(url).host } catch { /* ungültige URL: curl meldet den Fehler */ }
  const jetzt = Date.now()
  const frei = (LETZTER_ABRUF.get(host) ?? 0) + MIN_ABSTAND_MS
  LETZTER_ABRUF.set(host, Math.max(jetzt, frei))
  if (frei > jetzt) await new Promise((r) => setTimeout(r, frei - jetzt))
}

/** Führt curl aus und liefert stdout als Text (zwischengespeichert je URL und Lauf). */
export function curlText(url, { timeout = 120, extra = [], ohneCache = false } = {}) {
  const schluessel = `${url} ${extra.join(' ')}`
  if (!ohneCache && ABRUF_CACHE.has(schluessel)) return ABRUF_CACHE.get(schluessel)
  const p = hoeflichWarten(url).then(() => new Promise((res, rej) => {
    execFile(
      'curl',
      ['-sS', '-L', '--fail-with-body', '--retry', '5', '--retry-max-time', '300', '-m', String(timeout), '-A', UA, ...extra, url],
      { maxBuffer: 256 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) rej(new Error(`curl ${url}: ${stderr || err.message} ${String(stdout).slice(0, 300)}`))
        else res(stdout)
      },
    )
  }))
  if (!ohneCache) {
    ABRUF_CACHE.set(schluessel, p)
    p.catch(() => ABRUF_CACHE.delete(schluessel))
  }
  return p
}

export async function curlJson(url, opts) {
  const t = await curlText(url, opts)
  try {
    return JSON.parse(t)
  } catch {
    throw new Error(`Keine JSON-Antwort von ${url}: ${t.slice(0, 200)}`)
  }
}

/** Streamt eine Datei durch einen Hash. */
export function hashDatei(pfad, algo = 'sha256') {
  return new Promise((res, rej) => {
    const h = createHash(algo)
    createReadStream(pfad)
      .on('data', (d) => h.update(d))
      .on('end', () => res(h.digest('hex')))
      .on('error', rej)
  })
}

export function freierPlatz(pfad = DATEN_DIR) {
  const s = statfsSync(pfad)
  return s.bavail * s.bsize
}

/** Belegung des Datenbereichs in Bytes (ohne gemeinsame Werkzeugordner mit _-Präfix). */
export function belegung(pfad = DATEN_DIR) {
  return new Promise((res) => {
    execFile('du', ['-sb', '--exclude=_*', pfad], (err, out) => res(err ? 0 : Number(String(out).split('\t')[0])))
  })
}

/**
 * Prüft vor einem Download, ob Platz und Budget reichen.
 * Wirft mit verständlicher Meldung, wenn nicht.
 */
export async function pruefePlatz(benoetigt, faktor = 1) {
  const frei = freierPlatz()
  const belegt = await belegung()
  const bedarf = benoetigt * faktor
  if (frei - bedarf < RESERVE_BYTES) {
    throw new Error(`Zu wenig Platz: frei ${gb(frei)}, Bedarf ${gb(bedarf)}, Reserve ${gb(RESERVE_BYTES)}`)
  }
  if (belegt + bedarf > BUDGET_BYTES) {
    throw new Error(`Budget überschritten: belegt ${gb(belegt)} + Bedarf ${gb(bedarf)} > ${gb(BUDGET_BYTES)}`)
  }
  return { frei, belegt }
}

export function gb(b) {
  return `${(b / 1e9).toFixed(2)} GB`
}

/**
 * Prüft einen relativen Pfad aus einer fremden Quelle (Dateiliste, Archiv):
 * keine absoluten Pfade, kein `..`, keine Steuerzeichen.
 */
export function sichererRelPfad(rel) {
  const norm = String(rel).replace(/\\/g, '/').replace(/^\.\/+/, '')
  if (!norm || norm.startsWith('/') || /^[a-zA-Z]:/.test(norm)) throw new Error(`Unsicherer Pfad: ${rel}`)
  if (norm.split('/').some((t) => t === '..')) throw new Error(`Unsicherer Pfad: ${rel}`)
  if (/[\u0000-\u001f]/.test(norm)) throw new Error(`Unsicherer Pfad: ${rel}`)
  return norm
}

export function innerhalb(basis, ziel) {
  const b = resolve(basis) + sep
  const z = resolve(ziel)
  if (!z.startsWith(b)) throw new Error(`Pfad verlässt den Zielordner: ${ziel}`)
  return z
}

export function schreibeJson(pfad, obj) {
  ensureDir(dirname(pfad))
  const tmp = `${pfad}.tmp`
  writeFileSync(tmp, JSON.stringify(obj, null, 2) + '\n')
  renameSync(tmp, pfad)
}

export function leseJson(pfad, ersatz = null) {
  if (!existsSync(pfad)) return ersatz
  return JSON.parse(readFileSync(pfad, 'utf8'))
}

export function groesse(pfad) {
  try {
    return statSync(pfad).size
  } catch {
    return -1
  }
}

/** Einfache Argumentauswertung: --name wert, --flag. */
export function args(argv = process.argv.slice(2)) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=')
      if (v !== undefined) out[k] = v
      else if (argv[i + 1] && !argv[i + 1].startsWith('--')) out[k] = argv[++i]
      else out[k] = true
    } else out._.push(a)
  }
  return out
}

/** Startet einen Prozess und reicht die Ausgabe durch. */
export function lauf(cmd, argv, opts = {}) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, argv, { stdio: opts.stdio ?? 'inherit', ...opts })
    p.on('error', rej)
    p.on('exit', (code) => (code === 0 ? res() : rej(new Error(`${cmd} endete mit ${code}`))))
  })
}

/** Erlaubte Lizenzen für Produktentwicklung ohne gesonderte Freigabe. */
export const OFFENE_LIZENZEN = new Set(['CC-BY-4.0', 'CC0-1.0', 'PDDL-1.0', 'CC-BY-3.0', 'LGPL', 'MIT', 'ODC-BY-1.0'])

/** Normalisiert Lizenzangaben der Repositorien auf SPDX-ähnliche Kürzel. */
export function normLizenz(s) {
  if (!s) return null
  const t = String(s).toLowerCase()
  if (/(^|[^a-z])nc([^a-z]|$)/.test(t)) return 'CC-BY-NC'
  if (t.includes('non-commercial') || t.includes('noncommercial')) return 'CC-BY-NC'
  if (/cc[- ]?by[- ]?4|by\/4\.0|attribution 4\.0/.test(t)) return 'CC-BY-4.0'
  if (/cc[- ]?by[- ]?3|by\/3\.0/.test(t)) return 'CC-BY-3.0'
  if (t.includes('cc0') || t.includes('zero')) return 'CC0-1.0'
  if (t.includes('pddl') || t.includes('public domain dedication')) return 'PDDL-1.0'
  if (t.includes('lgpl')) return 'LGPL'
  if (t === 'mit' || t.includes('mit license')) return 'MIT'
  if (t.includes('all_rights_reserved') || t.includes('all rights reserved')) return 'ALLE-RECHTE-VORBEHALTEN'
  return s
}
