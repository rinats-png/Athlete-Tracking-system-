// R12.16 – Welche Quelldateien landen in welchem Teilpaket, und was lädt der Start?
//
// Baut einmal mit derselben Konfiguration wie `scripts/pruefbau.sh` (Werte aus
// .env.example, VITE_TRAINING_PLAN=preview) in ein Wegwerfverzeichnis und hängt
// nur einen Berichts-Baustein an: er schreibt je Teilpaket die enthaltenen Module.
// Das Startpaket ist der Einstieg mit allen statisch eingebundenen Teilpaketen
// (was `index.html` lädt); alles hinter `import()` kommt erst beim Aufruf.
//
// Aufruf (aus dem Wurzelverzeichnis eines Standes):
//   node mockups/r12-chunks.mjs <wegwerf-outDir> > design/redesign/r12/performance/teilpakete-r12.json
import { build } from 'vite'
import { readFileSync } from 'node:fs'
import { relative } from 'node:path'

const outDir = process.argv[2]
if (!outDir) throw new Error('Ausgabeverzeichnis angeben')
for (const line of readFileSync('.env.example', 'utf8').split('\n')) {
  const m = /^([A-Z_]+)=(.*)$/.exec(line.trim())
  if (m) process.env[m[1]] = m[2]
}
process.env.VITE_TRAINING_PLAN = 'preview'

const root = process.cwd()
let report = null
const reporter = {
  name: 'r12-teilpakete',
  generateBundle(_opts, bundle) {
    const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
    const byName = new Map(chunks.map((c) => [c.fileName, c]))
    const entry = chunks.find((c) => c.isEntry)
    // Startpaket: Einstieg plus alle statisch eingebundenen Teilpakete (transitiv).
    const start = new Set()
    const stack = [entry.fileName]
    while (stack.length) {
      const f = stack.pop()
      if (start.has(f)) continue
      start.add(f)
      for (const i of byName.get(f)?.imports ?? []) stack.push(i)
    }
    const rel = (id) => relative(root, id.replace(/^\0/, '').split('?')[0])
    report = {
      einstieg: entry.fileName,
      startpaket: [...start],
      startModule: [...start].flatMap((f) => Object.keys(byName.get(f).modules).map(rel)).sort(),
      teilpakete: chunks.map((c) => ({
        datei: c.fileName,
        start: start.has(c.fileName),
        statisch: c.imports,
        dynamisch: c.dynamicImports,
        module: Object.entries(c.modules)
          .map(([id, m]) => ({ id: rel(id), bytes: m.renderedLength }))
          .sort((a, b) => b.bytes - a.bytes),
      })),
    }
  },
}

await build({ configFile: 'vite.config.ts', logLevel: 'error', build: { outDir, emptyOutDir: true }, plugins: [reporter] })
console.log(JSON.stringify(report, null, 1))
