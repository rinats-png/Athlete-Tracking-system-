import type { Plugin } from 'vite'

/** Vites eigener Helfer um jedes `import()`; sein Name steht nicht in der Schnittstelle, darum die Prüfung unten. */
const VITE_HELFER = '\0vite/preload-helper.js'

/**
 * Setzt `src/lib/bausteine.ts` an die Stelle von Vites Vorabladen (dort steht, warum)
 * und gibt ihm zu jedem `import()` die vollständige Dateiliste. Vite liesse sie weg,
 * wenn ein Baustein nur aus sich selbst besteht.
 */
export function nachladen(): Plugin {
  return {
    name: 'kydon-nachladen',
    apply: 'build',
    enforce: 'pre',
    config: () => ({
      build: {
        modulePreload: {
          resolveDependencies: (datei, teile, { hostType }) => (hostType === 'html' ? teile : [datei, ...teile.filter((t) => t !== datei)]),
        },
      },
    }),
    load(id) {
      if (id === VITE_HELFER) return "export { ladeBaustein as __vitePreload } from '@/lib/bausteine'"
    },
    generateBundle(_, bundle) {
      const code = Object.values(bundle).map((c) => (c.type === 'chunk' ? c.code : ''))
      if (!code.some((c) => c.includes('Failed to fetch dynamically imported module: ')) || code.some((c) => c.includes('vite:preloadError')))
        this.error('nachladen: Vites Helfer ist nicht ersetzt; ein gescheitertes Nachladen bliebe bis zum Neuladen gescheitert')
    },
  }
}
