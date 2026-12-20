// Prüffälle der Suchabstraktion (ohne Netz): node --test tools/motion-validation/sources/suche/suche.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRobots, passt } from './http.mjs';
import { normDoi, schluessel, zusammenfuehren, leererKandidat, lizenzVorbewertung } from './schema.mjs';

test('robots.txt: nur Gruppe * zählt, Platzhalter und Präfix', () => {
  const r = parseRobots('User-agent: Baiduspider\nDisallow: /\n\nUser-agent: *\nDisallow: /api\nAllow: /api/records/*/files\n');
  assert.equal(r.length, 2);
  assert.ok(passt('/api', '/api/records?q=x'));
  assert.ok(passt('/api/records/*/files', '/api/records/12/files/a.zip'));
  assert.ok(!passt('/api/records/*/files', '/search'));
});

test('DOI-Normierung und Schlüssel', () => {
  assert.equal(normDoi('https://doi.org/10.5281/ZENODO.123'), '10.5281/zenodo.123');
  assert.equal(normDoi('doi:10.7910/DVN/ABC'), '10.7910/dvn/abc');
  const a = { ...leererKandidat(), doi: '10.1/X' };
  assert.equal(schluessel(a), 'doi:10.1/x');
  assert.equal(schluessel({ ...leererKandidat(), url: 'https://x.org/a/?q=1' }), 'url:https://x.org/a');
});

test('Zusammenführen behält erste Angabe und sammelt Fundstellen', () => {
  const a = { ...leererKandidat(), name: 'A', fundstellen: [{ api: 'zenodo' }] };
  const b = { ...leererKandidat(), name: 'B', version: '2', fundstellen: [{ api: 'datacite' }] };
  const m = zusammenfuehren(a, b);
  assert.equal(m.name, 'A');
  assert.equal(m.version, '2');
  assert.equal(m.fundstellen.length, 2);
});

test('Lizenzvorbewertung: NC sperrt, CC BY/CC0 frei, leer unklar', () => {
  assert.deepEqual(lizenzVorbewertung('cc-by-nc-4.0'), { kommerziell: 'nein', freigabeNoetig: true });
  assert.deepEqual(lizenzVorbewertung('CC BY-NC-SA 4.0'), { kommerziell: 'nein', freigabeNoetig: true });
  assert.deepEqual(lizenzVorbewertung('cc-by-4.0'), { kommerziell: 'ja', freigabeNoetig: false });
  assert.deepEqual(lizenzVorbewertung('Creative Commons Zero v1.0 Universal'), { kommerziell: 'ja', freigabeNoetig: false });
  assert.deepEqual(lizenzVorbewertung('Creative Commons Attribution Non Commercial 4.0 International'), { kommerziell: 'nein', freigabeNoetig: true });
  assert.deepEqual(lizenzVorbewertung('CC-By Attribution-NonCommercial-NoDerivatives 4.0 International'), { kommerziell: 'nein', freigabeNoetig: true });
  assert.deepEqual(lizenzVorbewertung(null), { kommerziell: 'unklar', freigabeNoetig: true });
});
