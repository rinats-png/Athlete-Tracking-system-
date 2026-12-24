#!/usr/bin/env node
// Erzeugt docs/design/MATRIX-106.md: eine Zeile je Ansicht 001–106.
//
// Quellen: docs/design/ANSICHTEN-106.md (lokal) sowie die STAND- und
// FREMDPRUEFUNG-Dateien auf origin/cloud/design-a, design-b,
// abnahme-design-a und abnahme-design-b (über git show gelesen).
// Nichts wird ergänzt: was in den Quellen fehlt, steht als «unbekannt».
//
// Aufruf: node scripts/cloud/matrix106.mjs [--ref-namen <Ordner>]
// --ref-namen liest nur Dateinamen aus dem privaten Referenzordner (keine Bilder).

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ARGV = process.argv.slice(2);
const REF_ORDNER = ARGV.includes('--ref-namen') ? ARGV[ARGV.indexOf('--ref-namen') + 1] : null;
const AUSGABE = join(ROOT, 'docs', 'design', 'MATRIX-106.md');

const pad = (n) => String(n).padStart(3, '0');
const IDS = Array.from({ length: 106 }, (_, i) => pad(i + 1));
const fehler = (msg) => {
  throw new Error(`matrix106: ${msg}`);
};
const eindeutig = (arr) => [...new Set(arr)].sort();
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function git(args) {
  return execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}
const zeigen = (ref, pfad) => git(['show', `${ref}:${pfad}`]);
const kurzSha = (ref) => git(['rev-parse', '--short=9', ref]).trim();

// Ansichtsnummern 001–106 aus einem Text. Bereiche wie «003–006» werden aufgelöst.
// Zahlen mit Ziffern davor/danach (Hashes, Pixel, Daten) zählen nicht.
function nummern(text) {
  const out = [];
  const re = /(?<![\w./-])(\d{3})(?:\s*[–-]\s*(\d{3}))?(?![\w/])/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b > 106 || b < a) continue;
    for (let n = a; n <= b; n++) out.push(pad(n));
  }
  return out;
}

// Markdown-Abschnitte; Überschriften der Ebenen 2 und 3.
function abschnitte(text) {
  const out = [];
  let cur = { titel: '', zeilen: [] };
  for (const zeile of text.split('\n')) {
    const h = zeile.match(/^(#{2,3})\s+(.*)$/);
    if (h) {
      out.push(cur);
      cur = { titel: h[2].trim(), zeilen: [] };
    } else {
      cur.zeilen.push(zeile.trimEnd());
    }
  }
  out.push(cur);
  return out;
}

// Tabellenzeilen als Zellenlisten; Trennzeile entfällt.
function tabellenZeilen(zeilen) {
  return zeilen
    .filter((z) => /^\s*\|/.test(z) && !/^\s*\|\s*:?-{3,}/.test(z))
    .map((z) => z.split('|').slice(1, -1).map((c) => c.trim()));
}

const norm = (route) => route.replace(/`/g, '').trim();

// ---------- ANSICHTEN-106 ----------
function ansichtenLesen(text) {
  const map = new Map();
  for (const zeile of text.split('\n')) {
    if (!/^\|\s*\d{3}\s*\|/.test(zeile)) continue;
    const c = zeile.split('|').slice(1, -1).map((s) => s.trim());
    if (c.length !== 7) fehler(`ANSICHTEN-106: ${c.length} Spalten bei ${c[0]}`);
    if (map.has(c[0])) fehler(`ANSICHTEN-106: doppelte Nummer ${c[0]}`);
    map.set(c[0], {
      bereich: c[1],
      ansicht: c[2],
      route: norm(c[3]),
      referenz: c[4],
      stand: c[5],
      abweichung: c[6],
    });
  }
  for (const id of IDS) if (!map.has(id)) fehler(`ANSICHTEN-106: ${id} fehlt`);
  if (map.size !== 106) fehler(`ANSICHTEN-106: ${map.size} Zeilen statt 106`);
  return map;
}

// ---------- STAND A (Liste + Tabelle) ----------
// obs: {kz, id, status, text}; notizen: {kz, id, art, text}
function parseStandA(text, kz, obs, notizen) {
  const erwartet = {};
  for (const s of abschnitte(text)) {
    const t = s.titel;
    const anz = t.match(/\((\d+)\)/);
    if (/^umgesetzt/i.test(t)) {
      for (const z of s.zeilen.map((x) => x.trim()).filter(Boolean)) {
        if (/^\d{3}:/.test(z)) {
          const id = z.slice(0, 3);
          obs.push({ kz, id, status: 'umgesetzt', text: '' });
          notizen.push({ kz, id, art: 'notiz', text: z.slice(4).trim() });
        } else if (/^\d{3}\b/.test(z)) {
          for (const id of nummern(z)) obs.push({ kz, id, status: 'umgesetzt', text: '' });
        }
      }
      if (anz) erwartet.umgesetzt = Number(anz[1]);
    } else if (/^teilweise/i.test(t)) {
      for (const c of tabellenZeilen(s.zeilen)) {
        for (const id of nummern(c[0] ?? '')) {
          obs.push({ kz, id, status: 'teilweise', text: c.slice(1).filter((x) => x && x !== '–').join(' · ') });
        }
      }
      if (anz) erwartet.teilweise = Number(anz[1]);
    } else if (/^offen/i.test(t)) {
      for (const z of s.zeilen.map((x) => x.trim()).filter(Boolean)) {
        const mitText = [...z.matchAll(/(\d{3})\s*\(([^)]*)\)/g)];
        for (const m of mitText) obs.push({ kz, id: m[1], status: 'offen', text: m[2] });
        for (const id of nummern(z)) {
          if (!mitText.some((m) => m[1] === id)) obs.push({ kz, id, status: 'offen', text: '' });
        }
      }
      if (anz) erwartet.offen = Number(anz[1]);
    } else if (/^unverändert/i.test(t)) {
      const saetze = s.zeilen.join(' ').split(/(?<=\.)\s+(?=\d)/);
      for (const satz of saetze) {
        const status = /nicht gesichtet/.test(satz) ? 'nicht gesichtet' : 'unverändert';
        for (const id of nummern(satz)) obs.push({ kz, id, status, text: '' });
      }
    }
  }
  for (const [status, n] of Object.entries(erwartet)) {
    const ids = eindeutig(obs.filter((o) => o.kz === kz && o.status === status).map((o) => o.id));
    if (ids.length !== n) fehler(`${kz}: ${status} ergibt ${ids.length}, Überschrift nennt ${n}`);
  }
}

// ---------- STAND B (Tabellen) ----------
function parseStandB(text, kz, obs, notizen) {
  const erwartet = {};
  for (const s of abschnitte(text)) {
    const t = s.titel;
    const anz = t.match(/\((\d+)\)/);
    if (/^umgesetzt/i.test(t)) {
      for (const c of tabellenZeilen(s.zeilen)) {
        for (const id of nummern(c[0] ?? '')) obs.push({ kz, id, status: 'umgesetzt', text: c[1] ?? '' });
      }
      for (const z of s.zeilen) {
        if (/^Leerzustände/.test(z.trim())) {
          for (const id of nummern(z)) {
            obs.push({ kz, id, status: 'nur Leerzustand angeglichen', text: z.trim() });
          }
        }
      }
      if (anz) erwartet.umgesetzt = Number(anz[1]);
    } else if (/^offen/i.test(t)) {
      for (const c of tabellenZeilen(s.zeilen)) {
        for (const id of nummern(c[0] ?? '')) obs.push({ kz, id, status: 'offen', text: c[1] ?? '' });
      }
      if (anz) erwartet.offen = Number(anz[1]);
    } else if (/^Bekannte Punkte/i.test(t)) {
      for (const z of s.zeilen) {
        if (!/^- /.test(z)) continue;
        for (const id of nummern(z)) notizen.push({ kz: 'B', id, art: 'bekannt', text: z.slice(2).trim() });
      }
    }
  }
  for (const [status, n] of Object.entries(erwartet)) {
    const ids = eindeutig(obs.filter((o) => o.kz === kz && o.status === status).map((o) => o.id));
    if (ids.length !== n) fehler(`${kz}: ${status} ergibt ${ids.length}, Überschrift nennt ${n}`);
  }
}

// ---------- FREMDPRUEFUNG A (Nachprüfung) ----------
function parseFprA(text, routeId, fpr, notizen, maengel) {
  const secs = abschnitte(text);
  const zaehl = secs.find((s) => /^Zählung \(41/.test(s.titel));
  const acht = secs.find((s) => /^Die acht Befunde/.test(s.titel));
  const kopf = secs.find((s) => s.titel === 'Befunde');
  if (!zaehl || !acht || !kopf) fehler('FREMDPRUEFUNG-DESIGN-A: Abschnitt fehlt');

  const label = { 'wirklich umgesetzt': 'umgesetzt', teilweise: 'teilweise', offen: 'offen' };
  for (const c of tabellenZeilen(zaehl.zeilen)) {
    const status = label[c[0]];
    if (!status) continue;
    const ids = nummern(c[2] ?? '');
    if (eindeutig(ids).length !== Number(c[1])) fehler(`FPR-A ${status}: ${eindeutig(ids).length} statt ${c[1]}`);
    for (const id of ids) fpr.push({ quelle: 'A', id, status });
  }
  for (const z of zaehl.zeilen) {
    if (!/^- /.test(z)) continue;
    for (const id of nummern(z)) notizen.push({ kz: 'FPR-A', id, art: 'notiz', text: z.slice(2).trim() });
  }

  // Befunde F1–F8: Ort aus dem ersten Befundabschnitt, Stand aus der Nachprüfung.
  const befund = {};
  for (const c of tabellenZeilen(kopf.zeilen)) {
    const m = (c[0] ?? '').match(/^F(\d)$/);
    if (!m) continue;
    befund[`F${m[1]}`] = { gewicht: c[1], text: c[2], ids: nummern(c[2] ?? '') };
  }
  for (const c of tabellenZeilen(acht.zeilen)) {
    const m = (c[0] ?? '').match(/^F(\d)(?:–F?(\d))?$/);
    if (!m) continue;
    const von = Number(m[1]);
    const bis = m[2] ? Number(m[2]) : von;
    const status = (c[1] ?? '').replace(/\*\*/g, '');
    const kurz = status.split(/[:;(]/)[0].trim();
    for (let k = von; k <= bis; k++) {
      const key = `F${k}`;
      const b = befund[key];
      if (!b) fehler(`FPR-A: ${key} ohne Befundbeschreibung`);
      let ids = eindeutig([...b.ids, ...nummern(status)]);
      if (ids.length === 0 && /\/bericht\/</.test(b.text)) ids = [routeId('/bericht/:id')];
      for (const id of ids) {
        maengel.push({ id, text: `Fremdprüfung A, ${key} (${b.gewicht}, Nachprüfung: ${kurz}): ${b.text}` });
      }
    }
  }
}

// ---------- FREMDPRUEFUNG B ----------
function parseFprB(text, fpr, notizen, maengel) {
  const secs = abschnitte(text);
  const erwartet = { B1: ['023'], B2: ['059'], B3: ['023'] };
  for (const s of secs.filter((x) => /^B\d\b/.test(x.titel))) {
    const key = s.titel.slice(0, 2);
    const ids = eindeutig(nummern(`${s.titel}\n${s.zeilen.join('\n')}`));
    if (!erwartet[key]) fehler(`FPR-B: unbekannter Befund ${key}`);
    if (!gleich(ids, erwartet[key])) fehler(`FPR-B ${key}: Ansichten ${ids} statt ${erwartet[key]}`);
    for (const id of ids) maengel.push({ id, text: `Fremdprüfung B, ${s.titel}` });
    if (key === 'B1' || key === 'B2') {
      for (const id of ids) fpr.push({ quelle: 'B', id, status: `gezielter Prüffall rot (${key})` });
    }
  }

  const gering = secs.find((s) => /^Gering/.test(s.titel));
  for (const z of gering.zeilen) {
    if (!/^- /.test(z)) continue;
    for (const id of nummern(z)) maengel.push({ id, text: `Fremdprüfung B, gering: ${z.slice(2).trim()}` });
  }

  const urteil = secs.find((s) => /^Offene? Ansichten/.test(s.titel));
  for (const c of tabellenZeilen(urteil.zeilen)) {
    const ids = nummern(c[0] ?? '');
    if (ids.length === 0) continue;
    const u = (c[1] ?? '').replace(/\*\*/g, '');
    for (const id of ids) fpr.push({ quelle: 'B', id, status: `Urteil zur Begründung: ${u}` });
  }

  const umfang = secs.find((s) => /^Umfang/.test(s.titel));
  const specZeile = umfang.zeilen.find((z) => z.includes('abnahme-design-b.spec.ts'));
  if (!specZeile) fehler('FPR-B: Prüfzeile fehlt');
  const liste = specZeile.slice(specZeile.indexOf(': ') + 2, specZeile.indexOf(' je 320'));
  const gruen = eindeutig(nummern(liste));
  if (gruen.length !== 21) fehler(`FPR-B: ${gruen.length} grüne Ansichten statt 21`);
  for (const id of gruen) {
    fpr.push({ quelle: 'B', id, status: 'Prüffälle grün (abnahme-design-b.spec.ts, 320–1440 px)' });
  }
  const nicht = umfang.zeilen.find((z) => z.startsWith('**Nicht geprüft:**'));
  if (nicht) {
    for (const id of nummern(nicht)) {
      notizen.push({ kz: 'FPR-B', id, art: 'prüfgrenze', text: 'nur eingeschränkt geprüft (Prüfgrenze laut Quelle)' });
    }
  }
}

// ---------- Erzeugung ----------
const QUELLEN = [
  { kz: 'A1', ref: 'origin/cloud/design-a', datei: 'docs/design/STAND-A.md', label: 'design-a', typ: 'A' },
  { kz: 'A2', ref: 'origin/cloud/abnahme-design-a', datei: 'docs/design/STAND-A.md', label: 'abnahme-design-a', typ: 'A' },
  { kz: 'B1', ref: 'origin/cloud/design-b', datei: 'docs/design/STAND-B.md', label: 'design-b', typ: 'B' },
  { kz: 'B2', ref: 'origin/cloud/abnahme-design-b', datei: 'docs/design/STAND-B.md', label: 'abnahme-design-b', typ: 'B' },
];
const FPR = [
  { ref: 'origin/cloud/design-a', gegen: 'origin/cloud/abnahme-design-a', datei: 'docs/design/FREMDPRUEFUNG-DESIGN-A.md', typ: 'A' },
  { ref: 'origin/cloud/design-b', gegen: 'origin/cloud/abnahme-design-b', datei: 'docs/design/FREMDPRUEFUNG-DESIGN-B.md', typ: 'B' },
];

const ansichten = ansichtenLesen(readFileSync(join(ROOT, 'docs', 'design', 'ANSICHTEN-106.md'), 'utf8'));
const routeId = (route) => {
  const hits = IDS.filter((id) => ansichten.get(id).route === route);
  if (hits.length !== 1) fehler(`Route ${route}: ${hits.length} Treffer`);
  return hits[0];
};

const obs = [];
const notizen = [];
const fpr = [];
const maengel = [];
const quellenInfo = [];

for (const q of QUELLEN) {
  const text = zeigen(q.ref, q.datei);
  quellenInfo.push({ ref: q.ref, datei: q.datei, sha: kurzSha(q.ref) });
  if (q.typ === 'A') parseStandA(text, q.kz, obs, notizen);
  else parseStandB(text, q.kz, obs, notizen);
}
for (const f of FPR) {
  const text = zeigen(f.ref, f.datei);
  const gegen = zeigen(f.gegen, f.datei);
  if (text !== gegen) fehler(`${f.datei}: Fassung auf ${f.ref} und ${f.gegen} weicht ab`);
  quellenInfo.push({ ref: f.ref, datei: f.datei, sha: kurzSha(f.ref) });
  if (f.typ === 'A') parseFprA(text, routeId, fpr, notizen, maengel);
  else parseFprB(text, fpr, notizen, maengel);
}

// Mehrdeutige Angaben innerhalb einer Quelle melden (keine Auflösung erfinden).
for (const kz of ['A1', 'A2', 'B1', 'B2']) {
  const seen = new Map();
  for (const o of obs.filter((x) => x.kz === kz)) {
    const prev = seen.get(o.id);
    if (prev && prev !== o.status && !(prev === 'umgesetzt' || o.status === 'umgesetzt')) {
      console.warn(`Hinweis ${kz} ${o.id}: ${prev} und ${o.status}`);
    }
    seen.set(o.id, prev ?? o.status);
  }
}

// Referenzdateinamen: nur Namen, keine Inhalte.
const refNamen = REF_ORDNER ? new Set(readdirSync(REF_ORDNER)) : null;
const referenzDatei = (id) => {
  if (!refNamen) return 'unbekannt (kein Referenzordner angegeben)';
  const namen = ['', 'D', 'P', 'T'].map((p) => `${p}${id}.webp`).filter((n) => refNamen.has(n));
  return namen.length ? namen.join(', ') : 'unbekannt';
};

const LABEL = { A1: 'design-a', A2: 'abnahme-design-a', B1: 'design-b', B2: 'abnahme-design-b' };
const NOTIZ_LABEL = { A1: 'design-a', A2: 'abnahme-design-a', B1: 'design-b', B2: 'abnahme-design-b', B: 'Teil B (Bekannte Punkte)', 'FPR-A': 'Fremdprüfung A', 'FPR-B': 'Fremdprüfung B' };
const cell = (s) => String(s).replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const uniq = (arr) => [...new Set(arr.filter(Boolean))];

const zeilen = IDS.map((id) => {
  const a = ansichten.get(id);
  const beob = obs.filter((o) => o.id === id);
  const teilA = beob.some((o) => o.kz.startsWith('A') && o.status !== 'nicht gesichtet');
  const teilB = beob.some((o) => o.kz.startsWith('B'));
  const bearbeiter = teilA && teilB
    ? 'Teil A und Teil B (widersprüchlich zugeordnet)'
    : teilA ? 'Designumsetzung Teil A: Athlet, Diagnostik, Ergebnisse, Profil'
    : teilB ? 'Designumsetzung Teil B: Training, Timer, Sätze, Pläne, Coach'
    : 'unbekannt (in keiner Teil-Datei genannt)';

  // Umsetzungsstand: Repo-Stand plus frühere Versuche, getrennt nach Zweig.
  const frueh = ['A1', 'A2', 'B1', 'B2']
    .map((kz) => {
      const eintr = beob.filter((o) => o.kz === kz);
      if (!eintr.length) return null;
      return `${LABEL[kz]} «${uniq(eintr.map((e) => e.status)).join(' / ')}»`;
    })
    .filter(Boolean);
  const umsetzung = [
    `ANSICHTEN-106: Stand «${a.stand}», Referenzbild «${a.referenz}»`,
    frueh.length
      ? `früherer Versuch, gegen Original ungeprüft: ${frueh.join('; ')}`
      : 'früherer Versuch: keine Angabe',
  ].join('; ');

  // Abweichungen
  const abw = [];
  if (a.abweichung && a.abweichung !== '–' && !/nicht bestanden/.test(a.abweichung)) {
    abw.push(`ANSICHTEN-106: ${a.abweichung}`);
  }
  for (const o of beob) {
    if (o.text && o.status !== 'umgesetzt') abw.push(`${LABEL[o.kz]} («${o.status}»): ${o.text}`);
  }
  for (const n of notizen.filter((x) => x.id === id && x.art === 'notiz')) {
    abw.push(`${NOTIZ_LABEL[n.kz]} (Notiz): ${n.text}`);
  }

  // Prüfstatus
  const pr = [];
  for (const f of fpr.filter((x) => x.id === id)) {
    pr.push(f.quelle === 'A'
      ? `Fremdprüfung A (Nachprüfung, nur Chromium, 390 px hell): ${f.status}`
      : `Fremdprüfung B: ${f.status}`);
  }
  for (const n of notizen.filter((x) => x.id === id && x.art === 'prüfgrenze')) {
    pr.push(`Fremdprüfung B: ${n.text}`);
  }
  if (!pr.length) pr.push('nicht in den Fremdprüfungen A/B erfasst');

  // Mängel
  const mg = [];
  for (const m of maengel.filter((x) => x.id === id)) mg.push(m.text);
  for (const n of notizen.filter((x) => x.id === id && x.art === 'bekannt')) {
    mg.push(`Teil B, bekannter Punkt: ${n.text}`);
  }
  if (/nicht bestanden/.test(a.abweichung)) mg.push(`ANSICHTEN-106: ${a.abweichung}`);

  return [
    id,
    a.ansicht,
    a.bereich,
    a.route || 'unbekannt',
    referenzDatei(id),
    bearbeiter,
    'unbekannt (in den Quellen nicht angegeben)',
    umsetzung,
    uniq(abw).join(' ‖ ') || 'unbekannt',
    uniq(pr).join(' ‖ '),
    'unbekannt (in den Quellen nicht angegeben)',
    uniq(mg).join(' ‖ ') || 'keine in den Quellen dokumentiert',
    'nein (ANSICHTEN-106: bisher keine integriert)',
    'nein (keine Abnahme dokumentiert)',
  ];
});

if (zeilen.length !== 106) fehler(`${zeilen.length} Zeilen statt 106`);
if (!gleich(zeilen.map((z) => z[0]), IDS)) fehler('Nummernfolge ist nicht 001–106');

// Zusammenfassung (nur gezählte Angaben)
const zaehle = (fn) => IDS.filter(fn).length;
const standZaehl = {};
for (const id of IDS) standZaehl[ansichten.get(id).stand] = (standZaehl[ansichten.get(id).stand] ?? 0) + 1;
const hatKz = (kz) => (id) => obs.some((o) => o.kz === kz && o.id === id);
const fprA = fpr.filter((f) => f.quelle === 'A');
const fprB = fpr.filter((f) => f.quelle === 'B' && f.status.startsWith('Prüffälle'));
const sum = {
  ansichten: zaehle(() => true),
  standRepo: standZaehl,
  teilA1: zaehle(hatKz('A1')),
  teilA2: zaehle(hatKz('A2')),
  teilB1: zaehle(hatKz('B1')),
  teilB2: zaehle(hatKz('B2')),
  fprA: fprA.length,
  fprB: fprB.length,
  keinerTeil: zaehle((id) => !obs.some((o) => o.id === id)),
};
console.log(JSON.stringify(sum, null, 2));

const quellenZeilen = [
  `- \`docs/design/ANSICHTEN-106.md\` (lokal, Basis \`${git(['rev-parse', '--short=9', 'HEAD']).trim()}\`)`,
  ...quellenInfo.map((q) => `- \`${q.ref}\` (Commit \`${q.sha}\`): \`${q.datei}\``),
  '- Die FREMDPRUEFUNG-Dateien sind auf dem jeweiligen Abnahme-Zweig identisch (geprüft beim Lauf).',
];

const kopf = `# MATRIX-106: Umsetzungsstand je Ansicht

Erzeugt von \`scripts/cloud/matrix106.mjs\`. Nicht von Hand ändern, sondern neu erzeugen:
\`node scripts/cloud/matrix106.mjs --ref-namen <Ordner mit den Referenzdateinamen>\`.

## Quellen

${quellenZeilen.join('\n')}

## Lesehilfe

- **unbekannt**: in den Quellen nicht angegeben. Nichts wurde ergänzt.
- **früherer Versuch, gegen Original ungeprüft**: Stände aus \`cloud/design-a\`, \`design-b\`, \`abnahme-design-a\` und \`abnahme-design-b\`. Sie sind keine Abnahme.
- Teil B: «umgesetzt» heißt laut STAND-B: im Zweig geändert, nicht deckungsgleich mit der Vorlage.
- Fremdprüfung A: Nachprüfung über 41 Ansichten. Die frühere Zählung (28) ist ersetzt und wird nicht gezählt.
- Fremdprüfung B: 21 Prüffälle grün. Bei den offenen Ansichten steht das Urteil zur Begründung.
- Rolle: der Bereich aus ANSICHTEN-106. Die Quelle nennt keine eigene Rollenangabe.
- Referenz: nur der Dateiname im privaten Referenzordner (\`ref/inhalt/after\`, \`NNN.webp\`). Bilder sind nicht eingebunden. \`D\`/\`P\`/\`T\` sind Varianten, nur wo es sie gibt. Maßgeblich sind \`Ansichten.json\` (106 Einträge) und \`after/NNN.webp\`; die Angaben «Referenzbild» in ANSICHTEN-106 sind veraltet und werden nur übernommen.
- Komponenten und Screenshot: in keiner Quelle angegeben.
- Integration: laut ANSICHTEN-106 ist bisher keine Ansicht in \`cloud/integration\`.
- Abnahme: vergibt nur der Betreiber. Es liegt keine Abnahme vor.

## Zusammenfassung

- Zeilen: ${sum.ansichten} (Nummern 001–106, lückenlos)
- Ansichten ohne Referenz: ${zeilen.filter((z) => z[4] === 'unbekannt').length}
- Stand laut ANSICHTEN-106: ${Object.entries(standZaehl).map(([k, v]) => `${k} ${v}`).join(', ')}
- Früherer Versuch, Teil A: design-a ${sum.teilA1} Ansichten, abnahme-design-a ${sum.teilA2} Ansichten
- Früherer Versuch, Teil B: design-b ${sum.teilB1} Ansichten, abnahme-design-b ${sum.teilB2} Ansichten
- In keinem früheren Versuch genannt: ${sum.keinerTeil}
- Fremdprüfung A (Nachprüfung): ${sum.fprA} Ansichten mit Urteil
- Fremdprüfung B: ${sum.fprB} Ansichten mit grünen Prüffällen, dazu Urteile zur Begründung
- Abnahmen: 0. Integrationen: 0.

## Matrix

| ID | Name | Rolle | Route | Referenz | Bearbeiter | Komponenten | Umsetzungsstand | Abweichungen | Prüfstatus | Screenshot | Mängel | Integration | Abnahme |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
`;

const tabelle = zeilen.map((z) => `| ${z.map(cell).join(' | ')} |`).join('\n');
writeFileSync(AUSGABE, `${kopf}${tabelle}\n`, 'utf8');
console.log(`geschrieben: ${AUSGABE} (${zeilen.length} Zeilen)`);
