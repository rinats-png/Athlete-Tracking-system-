/**
 * Woran eine Person über Bestände hinweg erkannt wird: an ihren Anlagezeitpunkten.
 *
 * Es können mehrere sein. Wer zwei Geräte schon vor der ersten Anmeldung
 * benutzt hat, wurde auf jedem einzeln angelegt; beim Zusammenführen gilt der
 * früheste als `createdAt`, die übrigen bleiben in `origins`. Ginge einer
 * verloren, erkennte ein Bestand, der nur ihn kennt, die Person nicht wieder.
 * Dieselbe Person ist, wer mindestens einen Zeitpunkt gemeinsam hat.
 */
export interface Born {
  createdAt: string
  origins?: string[]
}

export const birthsOf = (a: Born): string[] => [...new Set([a.createdAt, ...(a.origins ?? [])])]

export const samePerson = (a: Born, births: readonly string[]): boolean => birthsOf(a).some((at) => births.includes(at))

/** Alle Zeitpunkte beider Seiten, auf jedem Gerät in derselben Ordnung. */
export function joinBirths(a: Born, births: readonly string[]): Born {
  const [createdAt, ...origins] = [...new Set([...birthsOf(a), ...births])].sort()
  return origins.length > 0 ? { createdAt, origins } : { createdAt }
}

/** Aus einem Dokument, wie es auf dem Server steht. Leer: Es sagt nichts darüber. */
export function birthsIn(document: unknown): string[] {
  const { createdAt, origins } = (document ?? {}) as { createdAt?: unknown; origins?: unknown }
  return [createdAt, ...(Array.isArray(origins) ? origins : [])].filter((at): at is string => typeof at === 'string' && at !== '')
}
