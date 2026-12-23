import path from 'node:path'
import { createServer } from 'vite'

/** Lädt Module aus `src` in Node, mit den Pfaden der App. `namen` ohne Endung, etwa `data/references`. */
export async function ladeModule(namen) {
  const wurzel = path.resolve(import.meta.dirname, '..')
  const server = await createServer({
    root: wurzel,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    resolve: { alias: { '@': path.join(wurzel, 'src') } },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    return await Promise.all(namen.map((m) => server.ssrLoadModule(`/src/${m}.ts`)))
  } finally {
    await server.close()
  }
}

/** Eine Messung, für die der Eintrag gemacht ist: Mitte der Altersspanne, alle Bedingungen erfüllt. */
export function passendeMessung(selectReferences, e, slug) {
  const r = e.requires ?? {}
  const sport = e.disciplineIds?.[0] ?? null
  const wert = e.mean ?? e.median ?? e.values?.[Math.floor(e.values.length / 2)] ?? e.bands?.find((b) => b.upTo > 0)?.upTo
  return selectReferences(slug, { ...r.values, [e.metricKey]: wert }, {
    sex: e.sex === 'all' ? 'female' : e.sex,
    ageYears: Math.floor((e.ageMin + Math.min(e.ageMax, 100)) / 2),
    disciplineIds: sport ? [sport] : [],
    mainSport: { disciplineId: sport, performanceLevel: r.performanceLevels?.[0] ?? null, position: r.position ?? '', weightClass: r.weightClass ?? '' },
    method: r.methods?.[0] ?? null,
    protocolVersion: r.protocolVersions?.[0] ?? null,
    bodyWeightKg: r.bodyWeightKg ? (r.bodyWeightKg.upTo ?? r.bodyWeightKg.above + 1) : null,
  })
}
