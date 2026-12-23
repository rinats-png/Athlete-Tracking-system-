import fs from 'node:fs'
const Echt = Date; globalThis.Date = class extends Echt { constructor(...a) { super(...(a.length ? a : [1798000000000])) } static now() { return 1798000000000 } }
let n = 0; crypto.randomUUID = () => '00000000-0000-4000-8000-' + String(n++).padStart(12, '0'); Math.random = () => 0.5
const dir = new URL('.', import.meta.url).pathname
const A = await import(dir + 'ohne/zz-zod-entry.js'), B = await import(dir + 'mit/zz-zod-entry.js')
const ordner = process.argv[2], stufe = Number(process.argv[3] ?? 40)
const corpus = fs.readdirSync(ordner).map((f) => JSON.parse(fs.readFileSync(ordner + '/' + f, 'utf8')))
let seed = 7; const zufall = (m) => (seed = (seed * 48271) % 2147483647) % m
const werte = [null, undefined, -1, 0, 1, 0.5, 121, 401, 1e12, NaN, Infinity, '', 'x', 'x'.repeat(2500), '2026-13-45', true, [], {}, ['x'], { x: 1 }]
const pfade = (o, p = [], out = []) => { if (o && typeof o === 'object') for (const k of Object.keys(o)) { out.push([...p, k]); pfade(o[k], [...p, k], out) } return out }
const zeigen = (v) => JSON.stringify(v, (k, x) => x === undefined ? '∅' : typeof x === 'number' && !Number.isFinite(x) ? String(x) : x)
const lauf = (M, x) => { n = 0; const out = []
  const t = (name, f) => { try { out.push([name, f()]) } catch (e) { out.push([name, 'WIRFT ' + e.name + ' ' + e.message]) } }
  t('bestand', () => M.store.parseStoredData(structuredClone(x)))
  t('fehler', () => M.store.storedDataSchema.safeParse(structuredClone(x)).error?.issues)
  t('athlet', () => (x?.athletes ?? []).map?.((a) => M.store.parseAthlete(structuredClone(a))))
  return zeigen(out) }
let faelle = 0, anders = [], mitFehler = 0, migriert = new Set(), gerettet = 0
const pruefe = (x) => { faelle++; const a = lauf(A, x), b = lauf(B, x); if (a !== b) anders.push({ a: a.slice(0, 600), b: b.slice(0, 600) })
  if (a.includes('"code":')) mitFehler++; const m = a.match(/"migratedFrom":(\d+)/); if (m) migriert.add(Number(m[1])) }
for (const [i, doc] of corpus.entries()) {
  pruefe(doc)
  const alle = pfade(doc)
  for (let j = 0; j < stufe && alle.length; j++) {
    const m = structuredClone(doc); const p = alle[zufall(alle.length)]; let o = m
    for (const k of p.slice(0, -1)) o = o[k]
    const w = werte[zufall(werte.length)]; if (w === undefined) delete o[p.at(-1)]; else o[p.at(-1)] = structuredClone(w)
    pruefe(m)
  }
  if (i < 25) for (let v = 1; v <= A.store.CURRENT_SCHEMA_VERSION + 1; v++) pruefe({ ...doc, version: v })
}
// Jede ausgeführte Schemaausfuhr einzeln mit Randwerten.
const schemata = Object.keys(A.store).filter((k) => /Schema$/.test(k) && A.store[k]?.safeParse)
for (const k of schemata) for (const w of werte) { faelle++; const f = (M) => zeigen(M.store[k].safeParse(w)); if (f(A) !== f(B)) anders.push({ a: k, b: String(w) }) }
console.log({ bestaende: corpus.length, faelle, mitFehler, schemata: schemata.length, migriertVon: [...migriert].sort((a, b) => a - b).length, abweichungen: anders.length })
if (anders.length) console.log(anders.slice(0, 3))
