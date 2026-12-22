/**
 * Inhaltsgleichheit unabhängig von der Reihenfolge der Schlüssel.
 *
 * DER FEHLER, DEN DAS BEHEBT (R11.6): Der Abgleich verglich das Serverdokument
 * mit `JSON.stringify` — Zeichen für Zeichen. Postgres legt `jsonb` aber mit
 * eigener Schlüsselreihenfolge ab (kürzere Schlüssel zuerst), das
 * zurückkommende Dokument ist also nie zeichengleich.
 *
 * `undefined` zählt wie «fehlt» — so, wie es auch in `jsonb` ankommt.
 */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => (v === undefined ? 'null' : canonicalJson(v))).join(',')}]`
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    const keys = Object.keys(record).filter((k) => record[k] !== undefined).sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(record[k])}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

/** Kurzer Fingerabdruck (FNV-1a, zweimal 32 Bit, dazu die Länge). */
export function fingerprint(value: unknown): string {
  const text = canonicalJson(value)
  let a = 0x811c9dc5
  let b = 0x01000193
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 0x01000193)
    b = Math.imul(b ^ c, 0x5bd1e995)
  }
  return `${text.length.toString(36)}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`
}

export function sameDocument(a: unknown, b: unknown): boolean {
  return canonicalJson(a) === canonicalJson(b)
}
