/**
 * Zentrale Testsperre (R13, Folge des zweiten Vorfalls mit gesperrten Testdaten).
 *
 * Alle Lesewerkzeuge (Bestandsaufnahme, Importer, Extraktion, Benchmark,
 * Auswertung, Berichte) entscheiden über dieses Modul, bevor sie eine Datei
 * öffnen. Die Entscheidung stützt sich ausschließlich auf
 *   - lib/aufteilung.json (einzige Quelle der Aufteilung) und
 *   - die Testfreigabe (lib/parameterabschluss.json + ausdrückliches --endtest).
 *
 * Grenze (ehrlich): Die Umgebung läuft als root. Dieses Gate ist eine
 * softwareseitige Sperre für alle Werkzeuge des Repositorys. Es verhindert kein
 * direktes `cat` oder `ffprobe` durch einen Benutzer mit Root-Rechten.
 * Echte Rechteisolation braucht getrennte Benutzer oder Speicher. Siehe
 * docs/r13/testsperre.md.
 *
 * Protokoll: <KYDON_DATEN>/_protokoll/freigaben.jsonl, nur anhängend, jede
 * Zeile mit Prüfsumme der Vorgängerzeile (Kette). Auch Ablehnungen werden
 * protokolliert. Ein Fehler beim Schreiben verweigert die Freigabe.
 */

import { createHash } from 'node:crypto'
import { appendFileSync, chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HIER = dirname(fileURLToPath(import.meta.url))
export const WERKZEUG_DIR = resolve(HIER, '..')
export const REPO_DIR = resolve(WERKZEUG_DIR, '..', '..')
export const AUFTEILUNG_PFAD = join(HIER, 'aufteilung.json')
export const PARAMETERABSCHLUSS_PFAD = join(HIER, 'parameterabschluss.json')
export const AUFTEILUNG_SCHEMA = 'kydon.testsperre.aufteilung.v1'
export const PARAMETER_SCHEMA = 'kydon.testsperre.parameterabschluss.v1'
const GRUPPEN = ['entwicklung', 'kalibrierung', 'test', 'gemischt', 'unbekannt']
const FREI = new Set(['entwicklung', 'kalibrierung'])
// Je höher, desto restriktiver. Bei Treffern mehrerer Regeln gewinnt der höhere Rang.
const RANG = { entwicklung: 0, kalibrierung: 0, unbekannt: 1, gemischt: 2, test: 3 }

export class GesperrtFehler extends Error {
  constructor(message, details = {}) {
    super(message)
    this.name = 'GesperrtFehler'
    this.details = details
  }
}

export function datenDirStandard() {
  return resolve(process.env.KYDON_DATEN ?? '/home/user/kydon-daten')
}

export function protokollPfadStandard(datenDir = datenDirStandard()) {
  return join(datenDir, '_protokoll', 'freigaben.jsonl')
}

/** Kanonische JSON-Form (Schlüssel sortiert) für die Prüfsummenkette. */
export function kanonisch(wert) {
  if (Array.isArray(wert)) return `[${wert.map(kanonisch).join(',')}]`
  if (wert && typeof wert === 'object') {
    return `{${Object.keys(wert).sort().filter((k) => wert[k] !== undefined).map((k) => `${JSON.stringify(k)}:${kanonisch(wert[k])}`).join(',')}}`
  }
  return JSON.stringify(wert)
}

const sha256 = (daten) => createHash('sha256').update(daten).digest('hex')

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Lädt und prüft die Aufteilung. Wirft bei jedem Formfehler (Gate bleibt zu). */
export function ladeAufteilung(pfad = AUFTEILUNG_PFAD) {
  const a = JSON.parse(readFileSync(pfad, 'utf8'))
  const fehler = []
  if (a.schema !== AUFTEILUNG_SCHEMA) fehler.push(`schema ist ${a.schema}`)
  if (!a.datensaetze || typeof a.datensaetze !== 'object') fehler.push('datensaetze fehlt')
  const pruefeRegeln = (name, regeln, standard) => {
    if (!['unbekannt', 'entwicklung', 'kalibrierung'].includes(standard)) fehler.push(`${name}: standard ungültig`)
    if (!Array.isArray(regeln)) { fehler.push(`${name}: regeln fehlt`); return }
    for (const r of regeln) {
      if (!GRUPPEN.includes(r.gruppe)) fehler.push(`${name}: gruppe «${r.gruppe}» unbekannt`)
      if (!r.grund) fehler.push(`${name}: regel ohne grund`)
      const formen = [r.muster != null, Array.isArray(r.personen), Array.isArray(r.dateien), r.alle === true].filter(Boolean).length
      if (formen !== 1) fehler.push(`${name}: genau eine der Formen muster/personen/dateien/alle erforderlich`)
      if (r.muster != null) { try { new RegExp(r.muster, 'iu') } catch { fehler.push(`${name}: muster ungültig`) } }
    }
  }
  for (const [kennung, ds] of Object.entries(a.datensaetze ?? {})) pruefeRegeln(kennung, ds.regeln, ds.standard)
  if (a.ergebnisse) pruefeRegeln('ergebnisse', a.ergebnisse.regeln, a.ergebnisse.standard)
  if (fehler.length) throw new Error(`Aufteilung ungültig (${pfad}): ${fehler.join('; ')}`)
  return a
}

/** Löst einen Werkzeugnamen (z. B. «mydeadlift») auf den Ordnernamen der Aufteilung auf. */
export function kennungAufloesen(aufteilung, kennung) {
  return aufteilung.aliase?.[kennung] ?? kennung
}

/** Passt eine Regel auf einen Pfad relativ zum Datensatzordner (Dateiname oder Teilpfad). */
export function regelTrifft(r, rel) {
  if (r.alle === true) return true
  if (Array.isArray(r.dateien)) return r.dateien.includes(rel) || r.dateien.includes(basename(rel))
  if (Array.isArray(r.personen)) {
    const re = new RegExp(`(?<![A-Za-z0-9])(${r.personen.map(escapeRegex).join('|')})(?![0-9])`, 'iu')
    return re.test(rel)
  }
  return new RegExp(r.muster, 'iu').test(rel)
}

/**
 * Gruppe einer Datei. Der restriktivste Treffer gewinnt. Ein Manifestvermerk
 * kann nur einschränken, nie öffnen. Ohne Treffer gilt der Standard des Datensatzes.
 */
export function gruppeVon(aufteilung, kennung0, rel, { manifestGruppe = null } = {}) {
  const kennung = kennungAufloesen(aufteilung, kennung0)
  const ds = aufteilung.datensaetze?.[kennung]
  if (!ds) return { gruppe: 'unbekannt', grund: `Datensatz «${kennung}» fehlt in aufteilung.json` }
  const treffer = (ds.regeln ?? []).filter((r) => regelTrifft(r, rel))
  const gesperrt = treffer.filter((r) => RANG[r.gruppe] > 0).sort((a, b) => RANG[b.gruppe] - RANG[a.gruppe])
  if (gesperrt.length) return { gruppe: gesperrt[0].gruppe, grund: gesperrt[0].grund }
  if (manifestGruppe && !FREI.has(manifestGruppe)) return { gruppe: 'unbekannt', grund: `Manifestvermerk «${manifestGruppe}»` }
  const frei = [...new Set(treffer.map((r) => r.gruppe))]
  if (frei.length > 1) return { gruppe: 'unbekannt', grund: 'widersprüchliche Freigaberegeln' }
  if (frei.length === 1) return { gruppe: frei[0], grund: treffer.find((r) => r.gruppe === frei[0]).grund }
  return ds.standard === 'unbekannt'
    ? { gruppe: 'unbekannt', grund: ds.hinweis ?? 'kein Eintrag für diese Datei; Standard gesperrt' }
    : { gruppe: ds.standard, grund: ds.hinweis ?? 'Standard des Datensatzes' }
}

/** Ergebnisdatei (Bericht, Protokollauszug) nach Gruppe. */
export function ergebnisGruppe(aufteilung, name) {
  const e = aufteilung.ergebnisse ?? { regeln: [], standard: 'entwicklung' }
  const treffer = e.regeln.filter((r) => regelTrifft(r, name))
  const gesperrt = treffer.filter((r) => RANG[r.gruppe] > 0).sort((a, b) => RANG[b.gruppe] - RANG[a.gruppe])
  if (gesperrt.length) return { gruppe: gesperrt[0].gruppe, grund: gesperrt[0].grund }
  return { gruppe: e.standard, grund: 'Ergebnis ohne Testkennzeichen' }
}

/**
 * Prüft die Parameterabschluss-Datei: Commit existiert, Modellversion, Parameter,
 * Bewertungsregeln und Prüfsummen der genannten Dateien stimmen mit dem Commit überein.
 */
export function pruefeParameterabschluss({ pfad = PARAMETERABSCHLUSS_PFAD, repoDir = REPO_DIR } = {}) {
  if (!existsSync(pfad)) return { ok: false, grund: 'Parameterabschluss fehlt (lib/parameterabschluss.json). Testfreigabe nicht möglich.' }
  let d
  try { d = JSON.parse(readFileSync(pfad, 'utf8')) } catch (e) { return { ok: false, grund: `Parameterabschluss nicht lesbar: ${e.message}` } }
  const fehl = []
  if (d.schema !== PARAMETER_SCHEMA) fehl.push('schema')
  if (!/^[0-9a-f]{40}$/.test(d.commit ?? '')) fehl.push('commit fehlt oder kein vollständiger Hash')
  else {
    try { execFileSync('git', ['-C', repoDir, 'cat-file', '-e', `${d.commit}^{commit}`], { stdio: 'ignore' }) } catch { fehl.push('commit unbekannt') }
  }
  if (!d.modellversion) fehl.push('modellversion fehlt')
  if (!d.parameter || typeof d.parameter !== 'object') fehl.push('parameter fehlen')
  if (!Array.isArray(d.bewertungsregeln) || d.bewertungsregeln.length === 0) fehl.push('bewertungsregeln fehlen')
  if (!d.festgeschriebenAm) fehl.push('festgeschriebenAm fehlt')
  if (!d.pruefsummen || typeof d.pruefsummen !== 'object' || Object.keys(d.pruefsummen).length === 0) fehl.push('pruefsummen fehlen')
  else if (!fehl.includes('commit fehlt oder kein vollständiger Hash') && !fehl.includes('commit unbekannt')) {
    for (const [rel, erwartet] of Object.entries(d.pruefsummen)) {
      try {
        const inhalt = execFileSync('git', ['-C', repoDir, 'show', `${d.commit}:${rel}`], { maxBuffer: 64 * 1024 * 1024 })
        if (sha256(inhalt) !== erwartet) fehl.push(`prüfsumme weicht ab: ${rel}`)
      } catch { fehl.push(`datei nicht im Commit: ${rel}`) }
    }
  }
  if (fehl.length) return { ok: false, grund: `Parameterabschluss unvollständig: ${fehl.join('; ')}` }
  return { ok: true, commit: d.commit, modellversion: d.modellversion, grund: 'Parameterabschluss geprüft' }
}

/**
 * Das Gate. Ein Objekt je Werkzeuglauf. Jede Freigabe und jede Ablehnung wird
 * im Protokoll festgehalten, bevor die Entscheidung wirksam wird.
 */
export class Testsperre {
  constructor({
    werkzeug,
    endtest = false,
    datenDir = datenDirStandard(),
    aufteilung = null,
    aufteilungPfad = AUFTEILUNG_PFAD,
    protokollPfad = null,
    parameterPfad = PARAMETERABSCHLUSS_PFAD,
    repoDir = REPO_DIR,
  } = {}) {
    if (!werkzeug) throw new Error('Testsperre: werkzeug fehlt')
    this.werkzeug = werkzeug
    this.endtest = endtest === true
    this.datenDir = datenDir
    this.aufteilung = aufteilung ?? ladeAufteilung(aufteilungPfad)
    this.protokollPfad = protokollPfad ?? protokollPfadStandard(datenDir)
    this.parameterPfad = parameterPfad
    this.repoDir = repoDir
  }

  /** Entscheidung ohne Öffnen der Datei. Keine Dateizugriffe außer Namen. */
  entscheide(kennung, rel, { manifestGruppe = null } = {}) {
    const { gruppe, grund } = gruppeVon(this.aufteilung, kennung, rel, { manifestGruppe })
    return { gruppe, grund, erlaubt: FREI.has(gruppe) }
  }

  /**
   * Gibt den absoluten Pfad frei oder wirft GesperrtFehler.
   * Testgruppe («test») und unbekannte Dateien («unbekannt») sind nur mit
   * endtest UND gültigem Parameterabschluss lesbar. «gemischt» ist nie freigegeben.
   */
  freigeben(kennung, rel, { manifestGruppe = null, sha256Manifest = null, grund = null } = {}) {
    const e = this.entscheide(kennung, rel, { manifestGruppe })
    const abs = join(this.datenDir, kennungAufloesen(this.aufteilung, kennung), rel)
    if (e.erlaubt) {
      this.protokolliere({ ereignis: 'freigabe', kennung, datei: rel, gruppe: e.gruppe, sha256: sha256Manifest, grund: grund ?? e.grund })
      return abs
    }
    const testFrei = this.endtest && (e.gruppe === 'test' || e.gruppe === 'unbekannt')
    if (testFrei) {
      const pa = pruefeParameterabschluss({ pfad: this.parameterPfad, repoDir: this.repoDir })
      if (!pa.ok) {
        this.protokolliere({ ereignis: 'verweigert', kennung, datei: rel, gruppe: e.gruppe, grund: `Testfreigabe abgelehnt: ${pa.grund}`, sha256: sha256Manifest })
        throw new GesperrtFehler(`Testfreigabe abgelehnt: ${pa.grund}`, { kennung, gruppe: e.gruppe })
      }
      this.protokolliere({ ereignis: 'testfreigabe', kennung, datei: rel, gruppe: e.gruppe, sha256: sha256Manifest, grund: grund ?? e.grund, modellversion: pa.modellversion, commit: pa.commit })
      return abs
    }
    this.protokolliere({ ereignis: 'verweigert', kennung, datei: rel, gruppe: e.gruppe, grund: e.grund, sha256: sha256Manifest })
    throw new GesperrtFehler(`Gesperrt (${e.gruppe}): ${kennung}/${rel} – ${e.grund}`, { kennung, gruppe: e.gruppe })
  }

  /** Ergebnisdatei lesen? Testergebnisse nur mit Testfreigabe. */
  freigebenErgebnis(name) {
    const e = ergebnisGruppe(this.aufteilung, name)
    if (e.gruppe === 'test' && !this.endtest) {
      this.protokolliere({ ereignis: 'verweigert', kennung: '_ergebnisse', datei: name, gruppe: 'test', grund: e.grund })
      throw new GesperrtFehler(`Ergebnis der Testgruppe gesperrt: ${name}`, { gruppe: 'test' })
    }
    if (e.gruppe === 'test') {
      const pa = pruefeParameterabschluss({ pfad: this.parameterPfad, repoDir: this.repoDir })
      if (!pa.ok) throw new GesperrtFehler(`Testfreigabe abgelehnt: ${pa.grund}`, { gruppe: 'test' })
      this.protokolliere({ ereignis: 'testfreigabe', kennung: '_ergebnisse', datei: name, gruppe: 'test', grund: e.grund, commit: pa.commit })
    }
    return join(this.datenDir, '_ergebnisse', name)
  }

  /**
   * Rekursive Suche: liefert nur Dateien, die freigegeben sind. Gesperrte Pfade
   * werden nicht geöffnet; nur ihre Namen werden gelesen, um sie auszuschließen.
   */
  sucheDateien(kennung, basis, { filter = () => true, manifestGruppe = () => null } = {}) {
    const erlaubt = []
    const gesperrt = { test: 0, gemischt: 0, unbekannt: 0 }
    const geh = (d) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name)
        if (e.isDirectory()) { geh(p); continue }
        if (!e.isFile()) continue
        const rel = relative(join(this.datenDir, kennung), p).split(sep).join('/')
        if (!filter(p)) continue
        const ent = this.entscheide(kennung, rel, { manifestGruppe: manifestGruppe(rel) })
        if (ent.erlaubt) erlaubt.push(p)
        else gesperrt[ent.gruppe] = (gesperrt[ent.gruppe] ?? 0) + 1
      }
    }
    geh(basis)
    this.protokolliere({ ereignis: 'suche', kennung, datei: null, gruppe: null, grund: `Suche: ${erlaubt.length} freigegeben, gesperrt ${JSON.stringify(gesperrt)}` })
    return { erlaubt, gesperrt }
  }

  /** Schreibt einen Protokolleintrag mit Kettenprüfsumme. Fehler → Wurf. */
  protokolliere(eintrag) {
    mkdirSync(dirname(this.protokollPfad), { recursive: true })
    const vorher = letzterHash(this.protokollPfad)
    const satz = { zeit: new Date().toISOString(), werkzeug: this.werkzeug, endtest: this.endtest, ...eintrag, vorher }
    satz.hash = sha256(kanonisch(satz))
    appendFileSync(this.protokollPfad, `${JSON.stringify(satz)}\n`, { flag: 'a' })
    try { chmodSync(this.protokollPfad, 0o444) } catch { /* bereits gesetzt */ }
    return satz
  }
}

function letzterHash(pfad) {
  if (!existsSync(pfad)) return null
  const zeilen = readFileSync(pfad, 'utf8').split('\n').filter(Boolean)
  if (!zeilen.length) return null
  return JSON.parse(zeilen[zeilen.length - 1]).hash
}

/** Prüft die Kette des Protokolls. Liefert die Fehlerstellen. */
export function pruefeProtokoll(pfad) {
  if (!existsSync(pfad)) return { ok: true, zeilen: 0, fehler: [] }
  const zeilen = readFileSync(pfad, 'utf8').split('\n').filter(Boolean)
  const fehler = []
  let vorher = null
  zeilen.forEach((z, i) => {
    let s
    try { s = JSON.parse(z) } catch { fehler.push({ zeile: i + 1, grund: 'kein JSON' }); return }
    const { hash, ...rest } = s
    if (s.vorher !== vorher) fehler.push({ zeile: i + 1, grund: 'Kette unterbrochen' })
    if (sha256(kanonisch(rest)) !== hash) fehler.push({ zeile: i + 1, grund: 'Prüfsumme passt nicht' })
    vorher = hash
  })
  return { ok: fehler.length === 0, zeilen: zeilen.length, fehler }
}

/** Kleine Hilfe für Werkzeuge, die nur eine Dateigröße für den Bestand brauchen. */
export function groesse(pfad) {
  return statSync(pfad).size
}
