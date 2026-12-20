/**
 * Adapter Multi-View Fitness (Datensatz A, Mendeley 10.17632/kgbb3yn47p.3, CC BY 4.0).
 *
 * Aufbau laut Originaleintrag: 26 Personen, 7 Übungen, je «good» und «bad»,
 * drei Ansichten (front, side, diagonal), Smartphone im Studio, 15 fps.
 * Übungen laut Beschreibung des Eintrags (nicht aus den Bildern):
 *   abs = standing dumbbell side bend, back = bent-over dumbbell row,
 *   bicep_curl = alternating dumbbell bicep curl, push_up = standard push-up,
 *   shoulder = standing dumbbell shoulder press, squat = bodyweight squat,
 *   tricep = overhead dumbbell triceps extension.
 * KEINE Wiederholungsmarken (nur MP4 und README).
 *
 * WICHTIG (R13.9, R13-M):
 * - Der Adapter öffnet KEIN Video. Pfad, Größe und SHA-256 stammen aus dem
 *   Inventar von R13-D (`inventar.json`); Bild- oder Inhaltsmerkmale
 *   (Fingerabdruck, ffprobe-Werte) liest er nicht.
 * - Personentrennung mit festem Startwert: die Personen werden nach
 *   SHA-256(SEED + Person) geordnet; die ersten 8 sind Test (gesperrt), die
 *   nächsten 5 Kalibrierung, der Rest Entwicklung. Mehrere Ansichten derselben
 *   Aufnahme gehören immer zu derselben Person und damit zur selben Gruppe.
 * - 33 Gruppen gleicher Dateien (gleicher SHA-256) unter widersprüchlichen
 *   Labels (R13-D) werden VOLLSTÄNDIG ausgeschlossen: kein Mitglied kommt ins
 *   Manifest. Sonst entstünden widersprüchliche Labels und Leckage zwischen
 *   Personen (z. B. dieselbe Datei als Schulterdrücken von Person 5 und als
 *   Trizeps von Person 6).
 * - Labels (Übung, Qualität, Ansicht) stehen nur im Manifest; die Erkennung
 *   sieht sie nie (lib/auswahl.mjs `seitenAuftrag`).
 */
import path from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { sha256Text } from '../lib/gemeinsam.mjs'

export const id = 'multiview'
export const beschreibung = 'Multi-View Fitness – 7 Übungen, 3 Ansichten, 26 Personen, gut/schlecht (CC BY 4.0), keine Wiederholungsmarken'

/** Fester Startwert der Personentrennung. Nie ändern, sonst wandern Personen zwischen den Gruppen. */
export const SEED = 'R13-M/A-multiview/2026-12-20'
export const AUFTEILUNG = { test: 8, kalibrierung: 5 }

export const UEBUNGEN = ['abs', 'back', 'bicep_curl', 'push_up', 'shoulder', 'squat', 'tricep']
export const ANSICHTEN = ['front', 'side', 'diagonal']

/** Labels aus dem Dateinamen `subject_<id>_<übung>_<qualität>_<ansicht>.mp4` (Dateiname geht vor Ordner). */
export function labelsAus(rel) {
  const name = path.basename(rel).replace(/\.[^.]+$/, '')
  const m = /^subject_(\d+)_(.+)_(good|bad)_(front|side|diagonal)$/.exec(name)
  if (!m) return null
  let uebung = m[2]
  if (uebung === 'bicep') uebung = 'bicep_curl'
  const teile = rel.split(/[\\/]/)
  const ordnerUebung = teile.length >= 5 ? teile[teile.length - 4] : null
  return { person: `subject_${m[1]}`, uebung, qualitaet: m[3], ansicht: m[4], ordnerWiderspruch: ordnerUebung != null && ordnerUebung !== m[2] ? { ordner: ordnerUebung, dateiname: m[2] } : null }
}

/** Personen → Gruppe, rein aus SEED und Person (reproduzierbar, unabhängig von Ergebnissen). */
export function personenGruppen(personen) {
  const geordnet = [...new Set(personen)].sort((a, b) => sha256Text(SEED + a).localeCompare(sha256Text(SEED + b)))
  const g = new Map()
  geordnet.forEach((p, i) => g.set(p, i < AUFTEILUNG.test ? 'test' : i < AUFTEILUNG.test + AUFTEILUNG.kalibrierung ? 'kalibrierung' : 'entwicklung'))
  return g
}

/** Gruppen gleichen Inhalts mit widersprüchlichen Labels → alle Mitglieder ausschließen. */
export function widerspruchsGruppen(videos) {
  const jeSha = new Map()
  for (const v of videos) jeSha.set(v.sha256, [...(jeSha.get(v.sha256) ?? []), v])
  const gruppen = []
  for (const [sha, liste] of jeSha) {
    if (liste.length < 2) continue
    const labels = new Set(liste.map((v) => `${v.labels.person}|${v.labels.uebung}|${v.labels.qualitaet}|${v.labels.ansicht}`))
    gruppen.push({ sha256: sha, mitglieder: liste.map((v) => v.rel), widerspruechlich: labels.size > 1 })
  }
  return gruppen
}

export function erkenne(wurzel) {
  return existsSync(path.join(wurzel, 'inventar.json'))
}

export async function manifest(wurzel) {
  const inv = JSON.parse(readFileSync(path.join(wurzel, 'inventar.json'), 'utf8'))
  const probleme = []
  const videos = []
  for (const v of inv.videoListe ?? []) {
    // Nur Pfad, Größe, SHA-256 — keine Bild- oder Inhaltsmerkmale.
    const rel = v.pfad
    const labels = labelsAus(rel)
    if (!labels || !v.sha256) {
      probleme.push({ rel, fehler: labels ? 'SHA-256 fehlt im Inventar' : 'Dateiname nicht lesbar' })
      continue
    }
    if (labels.ordnerWiderspruch) probleme.push({ rel, fehler: `Ordner «${labels.ordnerWiderspruch.ordner}», Dateiname «${labels.ordnerWiderspruch.dateiname}» → Übung ${labels.uebung}` })
    videos.push({ rel, sha256: v.sha256, bytes: v.groesse, labels })
  }
  const gruppen = widerspruchsGruppen(videos)
  const raus = new Set(gruppen.filter((g) => g.widerspruechlich).flatMap((g) => g.mitglieder))
  const gruppeJePerson = personenGruppen(videos.map((v) => v.labels.person))
  const eintraege = []
  const gesehen = new Set()
  for (const v of videos) {
    if (raus.has(v.rel)) continue
    if (gesehen.has(v.sha256)) {
      probleme.push({ rel: v.rel, fehler: 'gleicher Inhalt mit gleichem Label bereits aufgenommen' })
      continue
    }
    gesehen.add(v.sha256)
    const gruppe = gruppeJePerson.get(v.labels.person)
    const { ordnerWiderspruch: _o, person, ...labels } = v.labels
    eintraege.push({
      datei: path.join(wurzel, v.rel),
      rel: v.rel,
      gruppe,
      person,
      labels,
      referenz: { wiederholungen: null, herkunft: 'keine Wiederholungsmarken im Datensatz; Übung, Qualität und Ansicht sind Original-Datensatzlabels' },
      id: v.sha256.slice(0, 16),
      sha256: v.sha256,
      format: 'mp4',
      bytes: v.bytes,
      ...(gruppe === 'test' ? { gesperrt: true } : {}),
    })
  }
  eintraege.sort((a, b) => a.rel.localeCompare(b.rel))
  const anzahl = (g) => eintraege.filter((e) => e.gruppe === g).length
  const personenJe = (g) => [...gruppeJePerson].filter(([, x]) => x === g).length
  return {
    format: 'kydon.manifest.v1',
    datensatz: id,
    quelle: { doi: '10.17632/kgbb3yn47p.3', lizenz: 'CC BY 4.0' },
    trennung: {
      verfahren: `Personen geordnet nach SHA-256(SEED + Person); erste ${AUFTEILUNG.test} Test (gesperrt), nächste ${AUFTEILUNG.kalibrierung} Kalibrierung, Rest Entwicklung`,
      seed: SEED,
      personen: { entwicklung: personenJe('entwicklung'), kalibrierung: personenJe('kalibrierung'), test: personenJe('test') },
      videos: { entwicklung: anzahl('entwicklung'), kalibrierung: anzahl('kalibrierung'), test: anzahl('test') },
    },
    ausschluss: {
      grund: 'gleicher SHA-256 unter widersprüchlichen Labels (Person, Übung, Qualität oder Ansicht) — alle Mitglieder ausgeschlossen',
      gruppen: gruppen.filter((g) => g.widerspruechlich).length,
      videos: raus.size,
      gruppenListe: gruppen.filter((g) => g.widerspruechlich),
    },
    inventarVideos: videos.length,
    eintraege,
    probleme,
    erstellt: new Date().toISOString(),
  }
}
