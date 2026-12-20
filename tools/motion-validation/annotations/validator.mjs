/**
 * Prüfung von kydon.annotation.v1 (R13-V): Aufbau, Herkunft und Schreibrechte.
 *
 * Harte Regeln:
 *  1. Jede Angabe hat eine Herkunft mit Art, Quelle, Verfahren und Version.
 *  2. KYDON-Ausgaben (system 'kydon' oder Quelle/Verfahren nennt KYDON) sind nie
 *     Referenz: nur auto_einzelmodell oder auto_mehrmodell.
 *  3. Automatische (auto_*) und KI-visuell geprüfte Angaben werden NIE als
 *     mensch_geprueft oder professionell (oder original) gespeichert oder
 *     umgeschrieben. Eine menschliche Prüfung ist ein NEUES Ereignis mit
 *     Prüfvermerk (pruefung.durch = 'mensch') und darf nur vom Schreiber
 *     'mensch' kommen.
 *  4. Die Herkunft eines gespeicherten Ereignisses ist unveränderlich.
 *  5. Modellschätzungen (z. B. «MediaPipe aus Datensatz») sind nie referenzTauglich.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

export const ARTEN = ['original', 'professionell', 'mensch_geprueft', 'auto_einzelmodell', 'auto_mehrmodell', 'ki_visuell_geprueft', 'synthetisch']
export const AUTOMATISCH = new Set(['auto_einzelmodell', 'auto_mehrmodell', 'ki_visuell_geprueft'])
export const REFERENZARTEN = new Set(['original', 'professionell', 'mensch_geprueft'])
export const EREIGNISARTEN = ['wiederholung', 'teilwiederholung', 'umkehrpunkt', 'konzentrisch', 'exzentrisch', 'pause', 'vorbereitung', 'trackingverlust', 'abbruch', 'ungeeignete_perspektive', 'unsicher']

/** Welche Herkunft ein Schreiber speichern darf. */
export const SCHREIBRECHT = {
  import_original: new Set(['original', 'professionell', 'synthetisch', 'auto_einzelmodell']), // Importer: Datensatzangaben; Modellschätzungen des Datensatzes als auto_einzelmodell
  automatisch: new Set(['auto_einzelmodell', 'auto_mehrmodell', 'synthetisch']),
  ki_visuell: new Set(['ki_visuell_geprueft']),
  mensch: new Set(['mensch_geprueft']),
}

const MODELL = /mediapipe|blazepose|movenet|rtmpose|vitpose|openpose|posenet|modell|model|kydon|schätz/i

export const istKydon = (h) => h?.system === 'kydon' || /kydon/i.test(`${h?.quelle ?? ''} ${h?.verfahren ?? ''}`)

/** Alle Herkunftsangaben mit ihrem Ort (geerbte Herkunft eingesetzt). */
export function herkuenfte(a) {
  const aus = [{ ort: 'herkunft', h: a.herkunft }]
  const erb = (ort, x) => aus.push({ ort, h: x?.herkunft ?? a.herkunft, eigen: !!x?.herkunft })
  if (a.uebung) erb('uebung', a.uebung)
  if (a.beginn) erb('beginn', a.beginn)
  if (a.ende) erb('ende', a.ende)
  if (a.wiederholungen) erb('wiederholungen', a.wiederholungen)
  for (const e of a.ereignisse ?? []) erb(`ereignisse[${e.id}]`, e)
  for (const [i, l] of (a.labels ?? []).entries()) erb(`labels[${i}:${l.schluessel}]`, l)
  for (const m of a.messreihen ?? []) aus.push({ ort: `messreihen[${m.name}]`, h: m.herkunft, eigen: true })
  return aus
}

function pruefeHerkunft(h, ort, fehler) {
  if (!h || typeof h !== 'object') return fehler.push(`${ort}: Herkunft fehlt`)
  if (!ARTEN.includes(h.art)) fehler.push(`${ort}: unbekannte Herkunft «${h.art}»`)
  for (const f of ['quelle', 'verfahren', 'version']) if (!h[f] || typeof h[f] !== 'string') fehler.push(`${ort}: Herkunft.${f} fehlt`)
  if (istKydon(h) && !['auto_einzelmodell', 'auto_mehrmodell'].includes(h.art)) fehler.push(`${ort}: KYDON-Ausgabe darf nie Referenz sein (Herkunft «${h.art}» unzulässig)`)
  if (h.art === 'mensch_geprueft' && (h.pruefung?.durch !== 'mensch' || !h.pruefung?.kennung || !h.pruefung?.zeitpunkt)) fehler.push(`${ort}: mensch_geprueft ohne Prüfvermerk (pruefung.durch/kennung/zeitpunkt)`)
  if (h.pruefung && h.art !== 'mensch_geprueft') fehler.push(`${ort}: Prüfvermerk nur bei mensch_geprueft`)
}

const zeitOk = (x) => x == null || (typeof x === 'number' && Number.isFinite(x) && x >= 0)
const konfOk = (k) => k === null || (typeof k === 'number' && k >= 0 && k <= 1)

/** Aufbau und Herkunftsregeln prüfen. Liefert { ok, fehler[] }. */
export function validiere(a) {
  const fehler = []
  if (!a || typeof a !== 'object') return { ok: false, fehler: ['keine Annotation'] }
  if (a.format !== 'kydon.annotation.v1') fehler.push('format muss kydon.annotation.v1 sein')
  if (!a.video?.datensatz) fehler.push('video.datensatz fehlt')
  if (!/^[0-9a-f]{64}$/.test(a.video?.sha256 ?? '')) fehler.push('video.sha256 fehlt oder ungültig')
  if (!Array.isArray(a.ereignisse)) fehler.push('ereignisse fehlt')
  for (const { ort, h } of herkuenfte(a)) pruefeHerkunft(h, ort, fehler)
  for (const k of ['uebung', 'beginn', 'ende', 'wiederholungen']) if (a[k] && !konfOk(a[k].konfidenz)) fehler.push(`${k}: konfidenz 0..1 oder null`)
  if (a.beginn && !zeitOk(a.beginn.t)) fehler.push('beginn.t ungültig')
  if (a.ende && !zeitOk(a.ende.t)) fehler.push('ende.t ungültig')
  if (a.beginn && a.ende && a.ende.t < a.beginn.t) fehler.push('ende vor beginn')
  const ids = new Set()
  for (const e of a.ereignisse ?? []) {
    if (!e.id) fehler.push('Ereignis ohne id')
    else if (ids.has(e.id)) fehler.push(`Ereignis-id doppelt: ${e.id}`)
    ids.add(e.id)
    if (!EREIGNISARTEN.includes(e.art)) fehler.push(`${e.id}: unbekannte Art ${e.art}`)
    if (!konfOk(e.konfidenz)) fehler.push(`${e.id}: konfidenz 0..1 oder null`)
    if (![e.t, e.von, e.bis].every(zeitOk)) fehler.push(`${e.id}: Zeit ungültig`)
    if (e.t == null && (e.von == null || e.bis == null)) fehler.push(`${e.id}: t oder von/bis nötig`)
    if (e.von != null && e.bis != null && e.bis < e.von) fehler.push(`${e.id}: bis vor von`)
  }
  for (const m of a.messreihen ?? []) {
    if (typeof m.referenzTauglich !== 'boolean') fehler.push(`messreihen[${m.name}]: referenzTauglich fehlt`)
    if (m.referenzTauglich && (AUTOMATISCH.has(m.herkunft?.art) || MODELL.test(m.herkunft?.verfahren ?? '') && m.herkunft?.art !== 'professionell')) fehler.push(`messreihen[${m.name}]: Modellschätzung darf nicht referenzTauglich sein`)
  }
  return { ok: fehler.length === 0, fehler }
}

/** Darf dieser Schreiber diese Annotation speichern? (eigene, nicht geerbte Herkunft je Ort) */
export function pruefeSchreibrecht(a, schreiber, alt = null) {
  const recht = SCHREIBRECHT[schreiber]
  if (!recht) return { ok: false, fehler: [`unbekannter Schreiber ${schreiber}`] }
  const bekannt = new Set(alt ? herkuenfte(alt).map((x) => `${x.ort}|${x.h?.art}`) : [])
  const fehler = []
  for (const { ort, h } of herkuenfte(a)) {
    if (bekannt.has(`${ort}|${h?.art}`)) continue // unverändert übernommen
    if (!recht.has(h?.art)) fehler.push(`${ort}: Schreiber «${schreiber}» darf Herkunft «${h?.art}» nicht schreiben`)
  }
  return { ok: fehler.length === 0, fehler }
}

/**
 * Übergang alt → neu: Herkunft gespeicherter Angaben ist unveränderlich; vor
 * allem wird nie auto_* / ki_visuell_geprueft zu mensch_geprueft, professionell
 * oder original umgeschrieben. Entfernte Ereignisse sind erlaubt (z. B. Korrektur
 * durch einen neuen Lauf), werden aber gemeldet.
 */
export function pruefeUebergang(alt, neu) {
  const fehler = []
  const hinweise = []
  const a = new Map(herkuenfte(alt).map((x) => [x.ort, x.h]))
  for (const { ort, h } of herkuenfte(neu)) {
    const vorher = a.get(ort)
    if (!vorher || !h) continue
    if (vorher.art !== h.art) {
      if ((AUTOMATISCH.has(vorher.art) || vorher.art === 'synthetisch') && REFERENZARTEN.has(h.art)) fehler.push(`${ort}: «${vorher.art}» darf nie zu «${h.art}» umgeschrieben werden – menschliche Prüfung als neues Ereignis mit Prüfvermerk anlegen`)
      else fehler.push(`${ort}: Herkunft gespeicherter Angaben ist unveränderlich («${vorher.art}» → «${h.art}»)`)
    }
  }
  const neuIds = new Set((neu.ereignisse ?? []).map((e) => e.id))
  for (const e of alt.ereignisse ?? []) if (!neuIds.has(e.id)) hinweise.push(`Ereignis ${e.id} entfernt`)
  return { ok: fehler.length === 0, fehler, hinweise }
}

/** Validieren, Schreibrecht und Übergang prüfen, dann speichern. Wirft bei Verstoß. */
export function speichere(datei, a, { schreiber }) {
  const v = validiere(a)
  if (!v.ok) throw new Error(`Annotation ungültig: ${v.fehler.join('; ')}`)
  const alt = existsSync(datei) ? JSON.parse(readFileSync(datei, 'utf8')) : null
  const s = pruefeSchreibrecht(a, schreiber, alt)
  if (!s.ok) throw new Error(`Schreibrecht: ${s.fehler.join('; ')}`)
  if (alt) {
    const u = pruefeUebergang(alt, a)
    if (!u.ok) throw new Error(`Übergang: ${u.fehler.join('; ')}`)
  }
  mkdirSync(path.dirname(datei), { recursive: true })
  writeFileSync(datei, JSON.stringify(a, null, 1))
  return datei
}
