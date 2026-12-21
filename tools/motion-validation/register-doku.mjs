#!/usr/bin/env node
// npm run motion:register
// Erzeugt docs/r13/datensaetze.json aus Register (sources/quellen.json),
// Live-Prüfung (sources/live-pruefung.json), Repo-Manifesten und
// Bestandsaufnahmen (manifests/*.inventar.json) sowie – falls vorhanden – den
// lokalen Manifesten (Ladestatus). Enthält nur Metadaten und Aggregate.

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { DATEN_DIR, ladeQuellen, leseJson, MANIFEST_REPO_DIR, REPO_DIR, schreibeJson, WERKZEUG_DIR, zeit } from './lib/common.mjs'
import { anonymisiere, KENNUNG_MUSTER, ladeOderAnlegen } from './lib/kennungen.mjs'

const reg = ladeQuellen()
const live = leseJson(join(WERKZEUG_DIR, 'sources', 'live-pruefung.json'), { quellen: [] })
const aus = []
for (const q of reg.quellen.sort((a, b) => a.prioritaet - b.prioritaet)) {
  const l = live.quellen.find((x) => x.kennung === q.kennung) ?? {}
  const inv = leseJson(join(MANIFEST_REPO_DIR, `${q.kennung}.inventar.json`))
  const lokal = leseJson(join(DATEN_DIR, q.kennung, 'manifest.json'))
  const s = q.steckbrief ?? {}
  const v = inv?.videos
  const haupt = (m) => (m ? Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} (${n})`).join(', ') : null)
  let ladestatus
  if (lokal) ladestatus = lokal.vollstaendig ? (q.ladeplan?.modus === 'auswahl' ? 'Auswahl vollständig geladen' : 'vollständig geladen') : 'teilweise geladen'
  else ladestatus = { 'freigabe-noetig': 'nicht geladen – Freigabe nötig', 'zustimmung-noetig': 'nicht geladen – Zustimmung/Antrag nötig', 'nicht-erreichbar': 'nicht geladen – Quelle nicht erreichbar', manuell: 'nicht geladen' }[q.status] ?? 'nicht geladen'
  aus.push({
    kurz: q.kurz,
    kennung: q.kennung,
    prioritaet: q.prioritaet,
    name: q.name,
    herkunft: s.herkunft ?? null,
    repository: q.repository,
    doi: q.doi,
    url: q.url,
    version: l.version ?? lokal?.version ?? null,
    // Ist die Quelle bei der Live-Prüfung nicht erreichbar, gilt die beim Download geprüfte Lizenz (Manifest).
    lizenz: l.lizenzNorm
      ? { live: l.lizenzLive ?? null, norm: l.lizenzNorm, erwartet: q.lizenzErwartet, geprueft: l.geprueft ?? null }
      : { live: lokal?.lizenzRoh ?? lokal?.lizenz?.roh ?? null, norm: lokal?.lizenz?.norm ?? (typeof lokal?.lizenz === 'string' ? lokal.lizenz : null), erwartet: q.lizenzErwartet, geprueft: lokal?.abgerufen ?? null, hinweis: l.fehler ? `Live-Prüfung: ${String(l.fehler).slice(0, 120)}; Wert aus Download-Manifest` : 'Wert aus Download-Manifest' },
    bedingungen: s.bedingungen ?? null,
    statusRegister: q.status,
    personen: inv?.spezial?.personen ?? s.personen ?? null,
    uebungen: s.uebungen ?? null,
    klassen: s.klassen ?? null,
    videos: v?.anzahl ?? s.videos ?? null,
    wiederholungen: s.wiederholungen ?? null,
    perspektiven: s.perspektiven ?? null,
    aufloesung: { gemessen: haupt(v?.aufloesung) || null, lautEintrag: s.aufloesungLautEintrag ?? null },
    bildrate: { gemessen: v ? haupt(Object.fromEntries(Object.entries(v.bildrate ?? {}).reduce((m, [k, n]) => { const r = String(Math.round(Number(k))); m.set(r, (m.get(r) ?? 0) + n); return m }, new Map()))) : null, lautEintrag: s.bildrateLautEintrag ?? null },
    referenzverfahren: s.referenzverfahren ?? null,
    volumen: { eintragGB: l.volumenGB ?? null, oeffentlichGB: l.volumenOeffentlichGB ?? null, lokalGB: inv ? Number((inv.bytes / 1e9).toFixed(2)) : null },
    tatsaechlicheDateien: inv ? { anzahl: inv.dateien, formate: inv.formate } : l.dateien != null ? { anzahlImEintrag: l.dateien } : null,
    duplikate: inv?.duplikate ?? null,
    spezial: inv?.spezial ?? null,
    kiBildpruefung: s.kiBildpruefung ?? 'ungeklaert',
    kiBildpruefungBegruendung: s.kiBildpruefungBegruendung ?? null,
    verarbeitungsorte: s.verarbeitungsorte ?? null,
    eignung: s.eignung ?? null,
    einschraenkungen: s.einschraenkungen ?? null,
    ladestatus,
    hinweise: q.hinweise ?? null,
  })
}
// Personenkennungen der Originaldatensätze ersetzen (neutrale PRJ-Kennungen). Die Zuordnung
// bleibt lokal unter $KYDON_DATEN/_zuordnung/. Die Ersetzung läuft nur für Datensätze mit Muster.
for (const e of aus) {
  const muster = KENNUNG_MUSTER[e.kurz]
  if (!muster) continue
  const inv = leseJson(join(MANIFEST_REPO_DIR, `${e.kennung}.inventar.json`))
  const gefunden = new Set(Object.keys(inv?.spezial?.jePerson ?? inv?.spezial?.videosJePerson ?? {}))
  for (const t of JSON.stringify(e).match(muster) ?? []) gefunden.add(t)
  const zuordnung = ladeOderAnlegen(e.kennung, e.kurz, [...gefunden])
  Object.assign(e, anonymisiere(e, e.kurz, zuordnung))
}
const ziel = join(REPO_DIR, 'docs', 'r13', 'datensaetze.json')
schreibeJson(ziel, { schema: 'kydon.r13.datensaetze.v1', erzeugt: zeit(), erzeugtVon: 'tools/motion-validation/register-doku.mjs', datensaetze: aus })
console.log(`${aus.length} Datensätze → ${ziel}${existsSync(ziel) ? '' : ' (Fehler)'}`)
