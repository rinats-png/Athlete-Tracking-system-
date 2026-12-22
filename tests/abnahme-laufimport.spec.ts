import { expect, test } from '@playwright/test'
import { parseActivityExport } from '@/domain/activityImport'

/**
 * Nachprüfung M-D02 (Dezimalzeichen im Laufimport), unabhängig vom Erbauer.
 * Bedingung: Eine Strecke stimmt, oder die App fragt nach. Still falsch darf nie sein.
 */
const KOPF = 'Aktivitätstyp;Datum;Distanz;Dauer;Kalorien'
const zahl = (v: number, stellen: number, komma: boolean, gruppen: boolean) => {
  const [g, d] = v.toFixed(stellen).split('.')
  const ganz = gruppen ? g.replace(/\B(?=(\d{3})+$)/g, komma ? '.' : ',') : g
  return d ? `${ganz}${komma ? ',' : '.'}${d}` : ganz
}

test('4000 Zufallsdateien: Strecke richtig oder Nachfrage, die Antwort führt zum richtigen Wert', () => {
  let seed = 4711
  const r = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  const falsch: string[] = []
  let gefragt = 0
  for (let n = 0; n < 4000; n++) {
    const komma = r() < 0.5
    // Ein Drittel der Dateien führt ganze Meter mit Tausendertrennung («1.500», «800»), der Rest Kilometer.
    const meter = r() < 1 / 3
    const stellen = meter ? 0 : 1 + Math.floor(r() * 3)
    const werte = Array.from({ length: 1 + Math.floor(r() * 5) }, () => (meter ? 600 + Math.floor(r() * 20_000) : Number((0.5 + r() * 60).toFixed(stellen))))
    const zeilen = werte.map((v, i) => `Laufen;2026-05-${String(i + 1).padStart(2, '0')} 08:00:00;"${zahl(v, stellen, komma, meter)}";05:00:00;"${zahl(400 + Math.round(r() * 1500), 0, komma, true)}"`)
    const text = [KOPF, ...zeilen].join('\n')
    let report = parseActivityExport(text, 'Europe/Berlin')
    if (report?.ambiguousNumber) {
      gefragt++
      report = parseActivityExport(text, 'Europe/Berlin', komma ? ',' : '.')
    }
    const ist = report?.activities.map((a) => a.distanceM)
    const soll = werte.map((v) => Math.round(meter ? v : v * 1000))
    if (JSON.stringify(ist) !== JSON.stringify(soll)) falsch.push(`${zeilen.join(' / ')} -> ${ist}`)
  }
  expect(falsch.length, falsch.slice(0, 5).join('\n')).toBe(0)
  expect(gefragt).toBeGreaterThan(50)
})
