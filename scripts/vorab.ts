import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { APP_LOCALES } from '../src/i18n/locales'

/**
 * Erzeugt `vorab.js`: fordert beim Kaltstart GLEICHZEITIG mit dem Startpaket
 * an, was die Startseite dieses Geräts sonst erst danach nachforderte — die
 * Wörterbücher der gewählten Sprache und beim Trainer «Heute».
 *
 * `async`: sie beschleunigt nur und darf den Start nie aufhalten (Befund LZ-1).
 *
 * Eine eigene Datei statt Zeilen im HTML: die Inhaltsrichtlinie erlaubt keine
 * Inline-Skripte, und welche Teile gebraucht werden, weiss erst das Gerät.
 */
export function vorab(): Plugin {
  return {
    name: 'kydon-vorab',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'script', attrs: { src: '/vorab.js', async: true }, injectTo: 'head' }],
    generateBundle(_, bundle) {
      const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
      const entry = new Set(chunks.filter((c) => c.isEntry).map((c) => c.fileName))
      /** Teilpaket des Moduls samt allem, was es fest braucht (ohne Startpaket). */
      const teile = (...module: string[]): string[] => {
        const out = new Set<string>()
        const add = (datei: string) => {
          const c = bundle[datei]
          if (!c || c.type !== 'chunk' || entry.has(datei) || out.has(datei)) return
          out.add(datei)
          c.imports.forEach(add)
        }
        for (const m of module) {
          const c = chunks.find((x) => x.moduleIds.some((id) => id.endsWith(m)))
          if (!c) this.error(`vorab: ${m} steht in keinem Teilpaket`)
          add(c.fileName)
        }
        return [...out]
      }
      const sprachen = (l: string) => (l === 'de' || l === 'en' ? [l] : ['en', l])
      // Aus dem Register selbst gelesen, damit ein neues Inhaltsmodul nicht vergessen wird.
      const register = readFileSync(new URL('../src/i18n/contentRegistry.ts', import.meta.url), 'utf8')
      const inhalt = [...register.matchAll(/import\('@(\/data\/[\w/]+)'\)/g)].map((m) => `${m[1]}.ts`)
      const start = Object.fromEntries(APP_LOCALES.map((l) => [l,
        l === 'de' ? [] : teile(...sprachen(l).map((s) => `/i18n/${s}.json`), ...(l === 'en' ? [] : [`/i18n/content/${l}.json`, ...inhalt]))]))
      const zusatz = Object.fromEntries(APP_LOCALES.map((l) => [l, teile(...sprachen(l).map((s) => `/i18n/${s}.extra.json`))]))
      const trainer = teile('/features/coach/CoachToday.tsx')
      this.emitFile({
        type: 'asset',
        fileName: 'vorab.js',
        source: `(function(){try{if(location.pathname!=='/')return
var S=${JSON.stringify(start)},Z=${JSON.stringify(zusatz)},T=${JSON.stringify(trainer)}
var l=(localStorage.getItem('kydon.locale')||navigator.language||'de').toLowerCase().split(/[-_]/)[0]
if(l==='no'||l==='nn')l='nb'
if(!S[l])l='de'
var u=S[l]
if((localStorage.getItem('kydon.data.v1')||'').indexOf('"role":"coach"')>=0)u=u.concat(T,Z[l])
u.forEach(function(f){var e=document.createElement('link');e.rel='modulepreload';e.crossOrigin='';e.href='/'+f;document.head.appendChild(e)})
}catch(e){}})()
`,
      })
    },
  }
}
