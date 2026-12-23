/**
 * Vollständig lesen. PostgREST gibt höchstens 1000 Zeilen heraus und sagt es nicht, auch wenn die Anfrage mehr verlangt.
 *
 * `read` bekommt die letzte Zeile der vorigen Seite und liest ab dort weiter, nicht ab einer Position: zwischen zwei
 * Seiten verschwinden Zeilen. Fertig ist es erst mit einer leeren Seite. Ein Fehler bricht ab, statt den Rest still
 * wegzulassen.
 */
export async function* pages<T>(read: (last: T | null) => PromiseLike<{ data: unknown; error: unknown }>): AsyncGenerator<T[]> {
  let last: T | null = null
  for (;;) {
    const { data, error } = await read(last)
    if (error || !Array.isArray(data)) throw new Error('read_failed')
    if (data.length === 0) return
    last = data[data.length - 1] as T
    yield data as T[]
  }
}

/** «Nach dieser Zeile» für eine Ordnung über mehrere Spalten: gleich bis zu einer und in ihr grösser. */
export function after(row: object, columns: readonly string[]): string {
  const at = (c: string) => `"${String((row as Record<string, unknown>)[c]).replace(/[\\"]/g, '\\$&')}"`
  return columns.map((c, i) => `and(${[...columns.slice(0, i).map((p) => `${p}.eq.${at(p)}`), `${c}.gt.${at(c)}`].join(',')})`).join(',')
}

export function chunks<T>(list: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))
}
