// Wird per `node -I` aus katalog.sh gestartet. Schreibt TESTKATALOG.json und ALIAS.csv.
import fs from 'node:fs'
const [APP, OUT, HASH, REF] = process.argv.slice(2)
const PRIV = process.env.KYDON_PRIVAT ?? 'privat'  // lokale Eingaben (inventur/, QUELLEN.csv); nicht im Repository enthalten
const A = await import(APP)
const tests = A.TEST_CATALOG
const N = tests.length
const bySlug = new Map(tests.map((t) => [t.slug, t]))

// ---- Normalisierung für Namensabgleich
const norm = (s) => String(s ?? '').toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[^a-z0-9]+/g, ' ').trim()
const nameIndex = new Map() // normierter Name -> Set<slug>
const addName = (n, slug) => { const k = norm(n); if (!k) return; if (!nameIndex.has(k)) nameIndex.set(k, new Set()); nameIndex.get(k).add(slug) }
for (const t of tests) {
  addName(t.slug.replace(/_/g, ' '), t.slug)
  addName(t.name.de, t.slug); addName(t.name.en, t.slug)
  addName(t.shortName.de, t.slug); addName(t.shortName.en, t.slug)
}

// ---- Recherche-Testschlüssel aus den Unterlagen (Quelle je Schlüssel)
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''))
const csvRows = (p) => fs.readFileSync(p, 'utf8').replace(/^﻿/, '').split('\n').filter(Boolean).map((l) => l.split(';'))
const keys = new Map() // Schlüssel -> {quellen:Set, eintraege: n}
const addKey = (k, quelle) => {
  const s = String(k ?? '').trim(); if (!s) return
  if (!keys.has(s)) keys.set(s, { quellen: new Set(), eintraege: 0 })
  const e = keys.get(s); e.quellen.add(quelle); e.eintraege += 1
}
const geprueft = []
for (const rel of ['referenzen/geprueft.json', 'referenzen/prio2/geprueft.json']) {
  const f = `${PRIV}/${rel}`; if (!fs.existsSync(f)) continue
  const d = readJson(f); const list = Array.isArray(d) ? d : (d.eintraege ?? [])
  for (const e of list) { geprueft.push({ ...e, _quelle: rel }); addKey(e.test, rel) }
}
{
  const rows = csvRows(`${PRIV}/inventur/Referenzen.csv`).slice(1)
  for (const r of rows) addKey(r[7], 'inventur/Referenzen.csv (Spalte Test)')
}
{
  const rows = csvRows(`${PRIV}/QUELLEN.csv`).slice(1)
  for (const r of rows) addKey(r[1], 'QUELLEN.csv (Spalte Test)')
}
{
  const rows = csvRows(`${PRIV}/inventur/Tests.csv`).slice(1)
  for (const r of rows) addKey(r[8], 'inventur/Tests.csv (Test-ID)')
}

// ---- Zuordnung: nur eindeutige Treffer, Rest «unklar»
const alias = []
for (const [key, info] of [...keys].sort((a, b) => a[0].localeCompare(b[0]))) {
  let id = null, methode = 'unklar', hinweis = ''
  if (bySlug.has(key)) { id = key; methode = 'exakt' }
  else if (key === '*' || /^Disziplin-Filter/.test(key)) { hinweis = 'Platzhalter/Filter, kein Test' }
  else {
    const c = nameIndex.get(norm(key))
    if (c && c.size === 1) { id = [...c][0]; methode = 'name' }
    else if (c && c.size > 1) hinweis = `mehrdeutig: ${[...c].join(', ')}`
    else hinweis = 'kein Katalogtreffer'
  }
  alias.push({ schluessel: key, katalog_id: id ?? 'unklar', methode, quellen: [...info.quellen].join(' | '), eintraege: info.eintraege, hinweis })
}
const q = (v) => `"${String(v).replace(/"/g, '""')}"`
fs.writeFileSync(`${OUT}/ALIAS.csv`, ['recherche_schluessel;katalog_id;methode;quellen;anzahl_eintraege;hinweis',
  ...alias.map((a) => [a.schluessel, a.katalog_id, a.methode, a.quellen, a.eintraege, a.hinweis].map(q).join(';'))].join('\n') + '\n')

// ---- Katalog mit Sportarten und vorhandenen Referenzen
const aliasOf = new Map()
for (const a of alias) if (a.katalog_id !== 'unklar') { if (!aliasOf.has(a.katalog_id)) aliasOf.set(a.katalog_id, []); aliasOf.get(a.katalog_id).push(a.schluessel) }
const disc = A.DISCIPLINES
const katalog = tests.map((t) => {
  const app = A.referencesForTest(t)
  const rech = geprueft.filter((e) => aliasOf.get(t.slug)?.includes(e.test))
  return {
    id: t.slug,
    name: t.name,
    varianten: t.variant ?? null,
    protokoll: { modus: t.protocol.mode, dauer_s: t.protocol.durationSeconds ?? null, ziel_distanz_m: t.protocol.targetDistanceM ?? null, versuche: t.protocol.attempts ?? null },
    einheit: t.primaryUnit,
    richtung: t.direction,
    kategorie: t.category,
    kennzahlen: { haupt: t.primaryMetric, weitere: t.derivedMetrics, achsen: t.dimensionMetrics },
    sportarten: disc.flatMap((d) => d.tests.filter((x) => x.slug === t.slug).map((x) => ({ id: d.id, kategorie: d.categoryId, rolle: x.role, herkunft: x.provenance }))),
    vorhandene_referenzen: {
      app_anzahl: app.length,
      app: app.map((e) => ({ kennzahl: e.metricKey, geschlecht: e.sex ?? null, alter: `${e.ageMin ?? ''}-${e.ageMax ?? ''}`, verfahren: e.method ?? null, quelle: e.source?.study ?? null, lizenz: e.source?.license ?? null })),
      recherche_geprueft_anzahl: rech.length,
      recherche_schluessel: aliasOf.get(t.slug) ?? [],
    },
  }
})
fs.writeFileSync(`${OUT}/TESTKATALOG.json`, JSON.stringify({ quelle: { git_ref: REF, commit: HASH, datei: 'src/data/testCatalog.ts (TEST_CATALOG)' }, anzahl: N, tests: katalog }, null, 2) + '\n')
const nZuord = alias.filter((a) => a.katalog_id !== 'unklar').length
console.log(JSON.stringify({ N, schluessel: alias.length, zugeordnet: nZuord, unklar: alias.length - nZuord, app_refs_total: A.REFERENCES.length, tests_mit_app_refs: katalog.filter((k) => k.vorhandene_referenzen.app_anzahl).length, tests_mit_recherche: katalog.filter((k) => k.vorhandene_referenzen.recherche_geprueft_anzahl).length }))
