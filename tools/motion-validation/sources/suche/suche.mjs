#!/usr/bin/env node
// R13.2 – Datensatzsuche über offizielle, kontofreie APIs in mehreren Sprachen.
//
// Aufruf:
//   node tools/motion-validation/sources/suche/suche.mjs [Optionen]
//     --abfragen <datei>   Abfrageliste (Standard: abfragen.json neben diesem Skript)
//     --apis a,b,c         nur diese Adapter (Standard: alle)
//     --sprachen de,en     nur Abfragen in diesen Sprachen
//     --themen lauf,sprung nur diese Schwerpunkte
//     --n <zahl>           Treffer je Abfrage und API (Standard 10)
//     --dateien            Dateilisten nachladen (Figshare, Dataverse, Hugging Face; Zenodo liefert sie direkt)
//     --aus <datei>        Ausgabe (Standard: /home/user/kydon-daten/_suche/kandidaten.json)
//     --nur-datensaetze    Publikationstreffer (Europe PMC, PubMed) weglassen
//     --ohne-cache         Zwischenspeicher nicht verwenden
//
// Ergebnis: JSON { schema, erzeugt, abfragen, fehler, kandidaten[] } im gemeinsamen Schema (schema.mjs),
// dedupliziert über DOI bzw. URL. Nur Metadaten, keine Datensatzdateien. Abrufraten und robots.txt
// werden in http.mjs eingehalten. Rohdaten der Suche bleiben außerhalb des Repositorys.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { adapter } from './adapter.mjs';
import { setzeCache, protokoll } from './http.mjs';
import { SCHEMA_VERSION, schluessel, zusammenfuehren } from './schema.mjs';

const hier = dirname(fileURLToPath(import.meta.url));
const DATEN = process.env.KYDON_DATEN || '/home/user/kydon-daten';

async function optionen(argv) {
  const o = { abfragen: join(hier, 'abfragen.json'), n: 10, aus: join(DATEN, '_suche', 'kandidaten.json'), cache: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const wert = () => argv[++i];
    if (a === '--abfragen') o.abfragen = wert();
    else if (a === '--apis') o.apis = wert().split(',');
    else if (a === '--sprachen') o.sprachen = wert().split(',');
    else if (a === '--themen') o.themen = wert().split(',');
    else if (a === '--n') o.n = Number(wert());
    else if (a === '--aus') o.aus = wert();
    else if (a === '--dateien') o.dateien = true;
    else if (a === '--nur-datensaetze') o.nurDatensaetze = true;
    else if (a === '--ohne-cache') o.cache = false;
    else if (a === '--hilfe' || a === '-h') {
      console.log(String(await readFile(fileURLToPath(import.meta.url), 'utf8')).split('\n').slice(1, 18).join('\n'));
      process.exit(0);
    } else throw new Error('Unbekannte Option: ' + a);
  }
  return o;
}

const PUBLIKATIONEN = new Set(['europepmc', 'ncbi']);

async function main() {
  const o = await optionen(process.argv.slice(2));
  if (o.cache) setzeCache(join(DATEN, '_suche', 'cache'));
  const liste = JSON.parse(await readFile(o.abfragen, 'utf8')).abfragen.filter(
    (a) => (!o.sprachen || o.sprachen.includes(a.sprache)) && (!o.themen || o.themen.includes(a.thema)),
  );
  const apis = Object.keys(adapter).filter(
    (n) => (o.apis ? o.apis.includes(n) : !adapter[n].standardAus) && !(o.nurDatensaetze && PUBLIKATIONEN.has(n)),
  );

  const gesamt = new Map();
  const fehler = [];
  let laeufe = 0;

  // Parallel über APIs (verschiedene Hosts), seriell je Host (http.mjs taktet).
  await Promise.all(
    apis.map(async (api) => {
      for (const a of liste) {
        if (a.apis && !a.apis.includes(api)) continue;
        if (a.prefix && api !== 'datacite') continue;
        try {
          const treffer = await adapter[api].suche(a, o.n);
          laeufe++;
          for (const k of treffer) {
            k.fundstellen.forEach((f) => (f.thema = a.thema));
            const s = schluessel(k);
            gesamt.set(s, gesamt.has(s) ? zusammenfuehren(gesamt.get(s), k) : k);
          }
          process.stderr.write(`· ${api.padEnd(11)} ${a.sprache} ${a.text.slice(0, 50).padEnd(50)} ${treffer.length}\n`);
        } catch (e) {
          fehler.push({ api, abfrage: a.text, sprache: a.sprache, fehler: String(e.message || e) });
          process.stderr.write(`✗ ${api.padEnd(11)} ${a.sprache} ${a.text.slice(0, 50)}: ${e.message}\n`);
        }
      }
    }),
  );

  if (o.dateien) {
    for (const k of gesamt.values()) {
      const api = k.quelleRoh?.split(':')[0];
      const name = api === 'hf' ? 'huggingface' : api;
      if (adapter[name]?.dateien && k.dateien.length === 0) {
        try {
          await adapter[name].dateien(k);
        } catch (e) {
          fehler.push({ api: name, eintrag: k.id, fehler: String(e.message || e) });
        }
      }
    }
  }

  // Sortierung: häufiger gefunden (mehr Abfragen/APIs) zuerst, dann Datensätze vor Publikationen.
  const kandidaten = [...gesamt.values()].sort(
    (a, b) =>
      Number(a.herkunft?.startsWith('Publikation') ?? 0) - Number(b.herkunft?.startsWith('Publikation') ?? 0) ||
      b.fundstellen.length - a.fundstellen.length,
  );

  await mkdir(dirname(o.aus), { recursive: true });
  await writeFile(
    o.aus,
    JSON.stringify(
      { schema: SCHEMA_VERSION, erzeugt: new Date().toISOString(), apis, abfragen: liste.length, laeufe, robotsAbweichungen: protokoll, fehler, kandidaten },
      null,
      2,
    ),
  );
  console.log(`${kandidaten.length} Kandidaten aus ${laeufe} Abfragen (${fehler.length} Fehler) → ${o.aus}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
