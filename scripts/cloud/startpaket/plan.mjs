import fs from 'node:fs'
const Echt = Date; globalThis.Date = class extends Echt { constructor(...a) { super(...(a.length ? a : [1798000000000])) } static now() { return 1798000000000 } }
let n = 0; crypto.randomUUID = () => '00000000-0000-4000-8000-' + String(n++).padStart(12, '0'); Math.random = () => 0.5
const dir = new URL('.', import.meta.url).pathname
const A = await import(dir + 'ohne/zz-zod-entry.js'), B = await import(dir + 'mit/zz-zod-entry.js')
const bloecke = []
for (const f of fs.readdirSync(process.argv[2])) for (const a of JSON.parse(fs.readFileSync(process.argv[2] + '/' + f)).athletes ?? []) for (const b of a?.trainingBlocks ?? []) bloecke.push(b)
const texte = new Set()
for (const b of bloecke) try { texte.add(A.plan.exportPlan(b)) } catch {}
let seed = 3; const z = (m) => (seed = (seed * 48271) % 2147483647) % m
const werte = [null, -1, 1e12, '', 'x'.repeat(3000), true, [], {}, 99]
const pfade = (o, p = [], out = []) => { if (o && typeof o === 'object') for (const k of Object.keys(o)) { out.push([...p, k]); pfade(o[k], [...p, k], out) } return out }
const lauf = (M, t) => { n = 0; try { return JSON.stringify([M.plan.importPlan(t, { newId: () => 'i' + n++, now: '2026-12-23T00:00:00.000Z', startDay: '2026-12-23', disciplineId: null, family: 'strength', trainingAgeYears: null, mode: 'guided' }), M.plan.planFileLibrary(t)]) } catch (e) { return 'WIRFT ' + e.message } }
let faelle = 0, anders = 0, abgelehnt = 0
for (const t of texte) for (let i = 0; i < 40; i++) {
  const m = JSON.parse(t); if (i) { const alle = pfade(m), p = alle[z(alle.length)]; let o = m; for (const k of p.slice(0, -1)) o = o[k]; o[p.at(-1)] = werte[z(werte.length)] }
  const x = JSON.stringify(m); faelle++; const a = lauf(A, x); if (a !== lauf(B, x)) anders++; if (/"ok":false|WIRFT/.test(a)) abgelehnt++
}
const t0 = [...texte][0]; console.log(t0?.slice(0, 200), lauf(A, t0).slice(0, 300))
console.log({ bloecke: bloecke.length, plandateien: texte.size, faelle, abgelehnt, abweichungen: anders })
