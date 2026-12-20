#!/usr/bin/env node
// R13.2 – Kandidaten am Originaleintrag prüfen (nur Metadaten, kein Download).
//
// Aufruf:
//   node tools/motion-validation/sources/suche/pruefe.mjs <doi|url> [...]  [--aus datei.json]
//   node tools/motion-validation/sources/suche/pruefe.mjs --liste dois.txt [--aus datei.json]
//
// Je Eintrag wird das Repositorium erkannt und dessen eigene API gelesen:
//   Zenodo (10.5281/zenodo.N) → /api/records/N (Lizenz, Version, Dateiliste mit Größe und Prüfsumme)
//   Figshare (10.6084/m9.figshare.N, plos/frontiers-Figshare) → /v2/articles/N
//   Harvard Dataverse (10.7910/DVN/…) → /api/datasets/:persistentId
//   sonst DataCite /dois/<doi> (Lizenz, Größe, Version laut Register; keine Dateiliste)
// Felder aus dem Originaleintrag landen in `bestaetigt`. Rohantworten bleiben im Cache unter
// /home/user/kydon-daten/_suche/cache, nicht im Repository.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { hole, setzeCache } from './http.mjs';
import { leererKandidat, normDoi, lizenzVorbewertung } from './schema.mjs';

const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten';
const kurz = (s, n = 1500) => (s ? String(s).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : null);
const heute = () => new Date().toISOString().slice(0, 10);

function neu(doi, url) {
  const k = leererKandidat();
  k.doi = normDoi(doi);
  k.url = url || (k.doi ? 'https://doi.org/' + k.doi : null);
  k.id = k.doi ? 'doi:' + k.doi : 'url:' + url;
  k.fundstellen = [{ api: 'pruefe', abfrage: doi || url, sprache: null, abgerufen: heute() }];
  return k;
}

function lizenzSetzen(k, angabe, spdx) {
  k.lizenz.angabe = angabe || null;
  k.lizenz.spdx = spdx || null;
  Object.assign(k.lizenz, lizenzVorbewertung(angabe || spdx));
  if (angabe || spdx) k.bestaetigt.push('lizenz.angabe');
}

async function zenodo(k, id) {
  const r = await hole(`https://zenodo.org/api/records/${id}`);
  const m = r.metadata;
  k.name = m.title;
  k.herkunft = 'Zenodo';
  k.url = r.links?.self_html || `https://zenodo.org/records/${id}`;
  k.version = m.version || null;
  k.veroeffentlicht = m.publication_date;
  lizenzSetzen(k, m.license?.id, m.license?.id);
  k.lizenz.bedingungen = m.access_right === 'open' ? 'offen, ohne Anmeldung' : `Zugriff: ${m.access_right}`;
  k.beschreibung = kurz(m.description);
  k.dateien = (r.files || []).map((f) => ({ name: f.key, groesse: f.size, url: f.links?.self || null, pruefsumme: f.checksum || null }));
  k.volumenBytes = k.dateien.reduce((s, f) => s + (f.groesse || 0), 0) || null;
  k.quelleRoh = 'zenodo:' + id;
  k.bestaetigt.push('name', 'version', 'dateien', 'volumenBytes', 'lizenz.bedingungen');
  k.verwandt = (m.related_identifiers || []).map((x) => `${x.relation}: ${x.identifier}`).slice(0, 8);
}

async function figshare(k, id) {
  const r = await hole(`https://api.figshare.com/v2/articles/${id}`);
  k.name = r.title;
  k.herkunft = 'Figshare' + (r.group_id ? '' : '');
  k.url = r.url_public_html;
  k.version = String(r.version);
  k.veroeffentlicht = r.published_date?.slice(0, 10);
  lizenzSetzen(k, r.license?.name, r.license?.name);
  k.lizenz.bedingungen = r.is_embargoed ? 'Sperrfrist' : 'offen, ohne Anmeldung';
  k.beschreibung = kurz(r.description);
  k.dateien = (r.files || []).map((f) => ({ name: f.name, groesse: f.size, url: f.download_url, pruefsumme: f.computed_md5 ? 'md5:' + f.computed_md5 : null }));
  k.volumenBytes = k.dateien.reduce((s, f) => s + (f.groesse || 0), 0) || null;
  k.quelleRoh = 'figshare:' + id;
  k.bestaetigt.push('name', 'version', 'dateien', 'volumenBytes');
}

async function dataverse(k, host, pid) {
  const r = await hole(`https://${host}/api/datasets/:persistentId/?persistentId=${encodeURIComponent(pid)}`);
  const v = r.data.latestVersion;
  const feld = (n) => v.metadataBlocks?.citation?.fields?.find((f) => f.typeName === n)?.value;
  k.name = feld('title');
  k.herkunft = 'Dataverse (' + host + ')';
  k.version = `${v.versionNumber}.${v.versionMinorNumber}`;
  k.veroeffentlicht = v.releaseTime?.slice(0, 10);
  lizenzSetzen(k, v.license?.name || (v.termsOfUse ? kurz(v.termsOfUse, 400) : null));
  const eingeschraenkt = (v.files || []).filter((f) => f.restricted).length;
  k.lizenz.bedingungen = eingeschraenkt ? `${eingeschraenkt} Dateien eingeschränkt (Antrag nötig)` : 'offen';
  k.beschreibung = kurz(feld('dsDescription')?.[0]?.dsDescriptionValue?.value);
  k.dateien = (v.files || []).map((f) => ({
    name: (f.directoryLabel ? f.directoryLabel + '/' : '') + f.dataFile.filename,
    groesse: f.dataFile.filesize,
    url: `https://${host}/api/access/datafile/${f.dataFile.id}`,
    pruefsumme: f.dataFile.checksum ? `${f.dataFile.checksum.type}:${f.dataFile.checksum.value}`.toLowerCase() : null,
    eingeschraenkt: !!f.restricted,
  }));
  k.volumenBytes = k.dateien.reduce((s, f) => s + (f.groesse || 0), 0) || null;
  k.quelleRoh = 'dataverse:' + pid;
  k.bestaetigt.push('name', 'version', 'dateien', 'volumenBytes', 'lizenz.bedingungen');
}

async function datacite(k) {
  const r = await hole(`https://api.datacite.org/dois/${encodeURIComponent(k.doi)}`);
  const a = r.data.attributes;
  k.name = a.titles?.[0]?.title;
  k.herkunft = a.publisher?.name || a.publisher;
  k.url = a.url;
  k.version = a.version || null;
  k.veroeffentlicht = a.publicationYear ? String(a.publicationYear) : null;
  const ri = a.rightsList?.find((x) => x.rightsIdentifier) || a.rightsList?.[0];
  lizenzSetzen(k, ri ? ri.rights || ri.rightsUri : null, ri?.rightsIdentifier);
  k.beschreibung = kurz(a.descriptions?.map((d) => d.description).join(' '));
  k.groesseRegister = a.sizes || [];
  k.formateRegister = a.formats || [];
  k.quelleRoh = 'datacite:' + k.doi;
  k.bestaetigt.push('name', 'version');
  k.einschraenkungen = 'Dateiliste nur über das Repositorium (DataCite liefert keine); Größe laut Register: ' + (a.sizes?.join(', ') || 'keine Angabe');
}

export async function pruefe(eingabe) {
  const doi = /^10\.|doi\.org\//i.test(eingabe) ? normDoi(eingabe) : null;
  const k = neu(doi, doi ? null : eingabe);
  let m;
  if (doi && (m = /^10\.5281\/zenodo\.(\d+)$/.exec(doi))) await zenodo(k, m[1]);
  else if (!doi && (m = /zenodo\.org\/records?\/(\d+)/.exec(eingabe))) await zenodo(k, m[1]);
  else if (doi && (m = /figshare\.(\d+)(\.v\d+)?$/.exec(doi))) await figshare(k, m[1]);
  else if (doi && /^10\.7910\/dvn\//.test(doi)) await dataverse(k, 'dataverse.harvard.edu', 'doi:' + doi.toUpperCase().replace('DOI:', ''));
  else if (doi && /^10\.34894\//.test(doi)) await dataverse(k, 'dataverse.nl', 'doi:' + doi.toUpperCase());
  else if (doi && /^10\.57745\//.test(doi)) await dataverse(k, 'entrepot.recherche.data.gouv.fr', 'doi:' + doi.toUpperCase());
  else if (doi) await datacite(k);
  else throw new Error('Nur DOIs oder Zenodo-URLs werden unterstützt: ' + eingabe);
  return k;
}

async function main() {
  const args = process.argv.slice(2);
  let aus = join(DATEN, '_suche', 'geprueft.json');
  const liste = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--aus') aus = args[++i];
    else if (args[i] === '--liste') liste.push(...(await readFile(args[++i], 'utf8')).split(/\s+/).filter((z) => z && !z.startsWith('#')));
    else liste.push(args[i]);
  }
  setzeCache(join(DATEN, '_suche', 'cache'));
  const ergebnisse = [];
  const fehler = [];
  for (const e of liste) {
    try {
      const k = await pruefe(e);
      ergebnisse.push(k);
      process.stderr.write(`✓ ${e}  ${k.lizenz.angabe ?? '–'}  ${k.dateien.length} Dateien  ${k.volumenBytes ? (k.volumenBytes / 1e6).toFixed(0) + ' MB' : ''}\n`);
    } catch (err) {
      fehler.push({ eingabe: e, fehler: String(err.message || err) });
      process.stderr.write(`✗ ${e}: ${err.message}\n`);
    }
  }
  await mkdir(dirname(aus), { recursive: true });
  await writeFile(aus, JSON.stringify({ erzeugt: new Date().toISOString(), fehler, kandidaten: ergebnisse }, null, 2));
  console.log(`${ergebnisse.length} geprüft, ${fehler.length} Fehler → ${aus}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => (console.error(e), process.exit(1)));
