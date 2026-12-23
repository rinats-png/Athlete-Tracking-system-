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
 * `fetch` statt `modulepreload`: ein gescheitertes merkt sich der Browser bis zum
 * Neuladen, und die Sprache käme nicht mehr an (`src/lib/bausteine.ts`).
 *
 * Eine eigene Datei statt Zeilen im HTML: die Inhaltsrichtlinie erlaubt keine
 * Inline-Skripte, und welche Teile gebraucht werden, weiss erst das Gerät.
 */
export function vorab(): Plugin {
  return {
    name: 'kydon-vorab',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (_, ctx) => {
        // `start.tsx` lädt erst nach der Bestandsprüfung in `main.tsx`; geholt
        // wird es gleichzeitig mit dem Einstieg, sonst entstünde eine Kette.
        const start = Object.values(ctx.bundle ?? {}).find((c) => c.type === 'chunk' && c.moduleIds.some((id) => id.endsWith('/src/start.tsx')))
        // Die Stildatei ebenso: wie vorher steht sie im HTML.
        const css = start && start.type === 'chunk' ? [...(start.viteMetadata?.importedCss ?? [])] : []
        return [
          { tag: 'script', attrs: { src: '/vorab.js', async: true }, injectTo: 'head' },
          ...css.map((datei) => ({ tag: 'link', attrs: { rel: 'stylesheet', crossorigin: true, href: `/${datei}` }, injectTo: 'head' as const })),
          ...(start ? [{ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${start.fileName}` }, injectTo: 'head' as const }] : []),
        ]
      },
    },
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
            // Aus dem Register selbst gelesen, damit ein neues Inhaltsmodul nicht vergessen wird.
      const register = readFileSync(new URL('../src/i18n/contentRegistry.ts', import.meta.url), 'utf8')
      const inhalt = [...register.matchAll(/import\('@(\/data\/[\w/]+)'\)/g)].map((m) => `${m[1]}.ts`)
      const start = Object.fromEntries(APP_LOCALES.map((l) => [l,
        l === 'de' ? [] : teile(`/i18n/${l}.json`, ...(l === 'en' ? [] : [`/i18n/content/${l}.json`, ...inhalt]))]))
      const trainer = teile('/features/coach/CoachToday.tsx')
      this.emitFile({
        type: 'asset',
        fileName: 'vorab.js',
        source: `(function(){try{if(location.pathname!=='/')return
var S=${JSON.stringify(start)},T=${JSON.stringify(trainer)}
var l=(localStorage.getItem('kydon.locale')||navigator.language||'de').toLowerCase().split(/[-_]/)[0]
if(l==='no'||l==='nn')l='nb'
if(!S[l])l='de'
var u=S[l]
if((localStorage.getItem('kydon.data.v1')||'').indexOf('"role":"coach"')>=0)u=u.concat(T)
u.forEach(function(f){fetch('/'+f).then(function(r){return r.blob()}).catch(function(){})})
}catch(e){}})()
`,
      })
    },
  }
}
