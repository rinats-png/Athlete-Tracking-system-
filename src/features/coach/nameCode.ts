/** Trennt die Kennung ab, die `athleteNames` an gleiche Namen hängt (« #1A2B»). */
export function splitCode(name: string): [base: string, code: string] {
  const match = /^(.*) (#[A-Z0-9]+)$/s.exec(name)
  return match ? [match[1], match[2]] : [name, '']
}

/** Für Auswahlfelder: geschlossen zeigen sie nur den Anfang, deshalb steht die Kennung vorn. */
export function codeFirst(name: string): string {
  const [base, code] = splitCode(name)
  return code ? `${code} · ${base}` : name
}
