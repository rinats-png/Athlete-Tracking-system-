/**
 * Feste Trennung nach Personen (R13.9) für die Referenzdatensätze von R13-B.
 *
 * Verfahren: Personenkennungen sortieren, mit mulberry32(seed) nach
 * Fisher-Yates mischen, dann der Reihe nach Entwicklung / Kalibrierung / Test.
 * Der Seed steht fest im Code und in der Doku; die Gruppen werden einmal
 * erzeugt und als JSON eingecheckt (split-<datensatz>.json). Testpersonen
 * werden erst ausgewertet, wenn das Verfahren festgelegt ist (`--test`).
 */
export const SEED = 20261220

export function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Personen in drei Gruppen teilen; `anteile` = Anzahl je Gruppe (Rest geht an Entwicklung). */
export function teile(personen, { seed = SEED, kalibrierung, test }) {
  const ids = [...new Set(personen)].sort()
  const r = mulberry32(seed)
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  const t = ids.slice(0, test).sort()
  const k = ids.slice(test, test + kalibrierung).sort()
  const e = ids.slice(test + kalibrierung).sort()
  return { seed, verfahren: 'sortiert, mulberry32-Fisher-Yates, dann Test | Kalibrierung | Entwicklung', entwicklung: e, kalibrierung: k, test: t }
}
