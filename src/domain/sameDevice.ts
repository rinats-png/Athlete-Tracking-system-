const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

/** Dasselbe Gerät? Nur dann sind zwei Reaktionszeiten vergleichbar. Leere Angaben sind nie gleich. */
export function sameDevice(a: string | null | undefined, b: string | null | undefined): boolean {
  return norm(a) !== '' && norm(a) === norm(b)
}
