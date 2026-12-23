import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'

/**
 * Unabhängige Abnahme zu D-26: Der Intervallvorschlag zählt Kalendertage am Ort der Messung.
 * Jede Zeitzone läuft in einem eigenen Prozess (`TZ`), die Sollwerte stehen von Hand daneben und
 * kommen nicht aus der App. Die Messzeiten sind Ortszeiten, bewusst kurz vor und nach Mitternacht.
 */
const ZONEN = ['Europe/Berlin', 'America/New_York', 'Pacific/Auckland', 'Pacific/Kiritimati', 'UTC'] as const

/** Name, Messzeiten in Ortszeit, Vorschlag in Tagen, dazu heute (Ortszeit) und Tage seit der letzten Messung. */
const FAELLE: [string, string[], number, string, number][] = [
  // Berlin stellt am 29.3.2026 und 25.10.2026 um, New York am 8.3. und 1.11., Auckland am 5.4. und 27.9.
  ['Frühjahr Berlin, abends dann morgens', ['2026-03-01T23:50', '2026-03-22T23:50', '2026-04-12T00:10'], 21, '2026-04-13T00:05', 1],
  ['Herbst Berlin', ['2026-10-01T00:10', '2026-10-22T00:10', '2026-11-12T23:50'], 21, '2026-11-13T00:05', 1],
  ['Frühjahr New York', ['2026-02-10T23:50', '2026-03-05T23:50', '2026-03-28T00:10'], 23, '2026-03-28T23:55', 0],
  ['Herbst New York', ['2026-10-10T00:10', '2026-10-30T00:10', '2026-11-19T23:50'], 20, '2026-11-21T00:01', 2],
  ['Auckland, Ende und Anfang der Sommerzeit', ['2026-03-20T23:50', '2026-04-10T00:10', '2026-05-01T23:50'], 21, '2026-05-02T00:01', 1],
  ['Auckland, Umstellung im September', ['2026-09-10T00:10', '2026-09-30T23:50', '2026-10-20T00:10'], 20, '2026-10-21T23:59', 1],
  ['gerade Anzahl Abstände: Median 24,5 wird 25', ['2026-03-10T12:00', '2026-04-03T00:10', '2026-04-28T23:50'], 25, '2026-04-28T23:59', 0],
  // Zwei von drei Abständen sind fast einen Tag kürzer als der Kalender: In Blöcken zu 24 Stunden käme überall 20 heraus.
  ['spät abends, dann früh morgens', ['2026-03-10T23:50', '2026-03-31T00:10', '2026-04-21T23:50', '2026-05-12T00:10'], 21, '2026-05-13T00:01', 1],
  ['Untergrenze 14', ['2026-03-27T23:50', '2026-03-30T00:10', '2026-04-01T23:50'], 14, '2026-04-02T00:10', 1],
  ['Reihenfolge der Eingabe ist gleich', ['2026-04-12T00:10', '2026-03-01T23:50', '2026-03-22T23:50'], 21, '2026-04-13T00:05', 1],
]

/** Rechnet in einem frischen Prozess mit der Zeitzone `tz`; `esbuild` bündelt die Fachlogik der App. */
function rechne(tz: string): { vorschlag: number | null; tage: number }[] {
  const code = `
    import { build } from 'esbuild'
    const r = await build({ stdin: { contents: "export * from '@/domain/retestPlan'; export { dueTests } from '@/domain/reminders'", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', write: false, platform: 'node', alias: { '@': process.cwd() + '/src' }, define: { 'import.meta.env': '{}' }, loader: { '.json': 'json' }, logLevel: 'silent' })
    const m = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'))
    const faelle = JSON.parse(process.argv[1])
    console.log(JSON.stringify(faelle.map(([, zeiten, , heute]) => {
      const liste = zeiten.map((z, i) => ({ id: 'r' + i, testSlug: 'plank_hold', performedAt: new Date(z).toISOString(), createdAt: new Date(z).toISOString(), values: {}, metrics: {}, score: 100, attempts: [] }))
      const f = m.dueTests(liste, { remindersEnabled: true, reminderIntervalDays: { plank_hold: 1 } }, new Date(heute))[0]
      return { vorschlag: m.suggestedIntervalDays(liste, 'plank_hold'), tage: f.overdueDays + 1, faellig: f.dueOn }
    })))`
  return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code, JSON.stringify(FAELLE)], { env: { ...process.env, TZ: tz }, encoding: 'utf8', maxBuffer: 1e8 }))
}

for (const tz of ZONEN)
  test(`${tz}: Vorschlag und Tage seit der letzten Messung nach Kalendertagen`, () => {
    const ist = rechne(tz)
    expect(ist.map((x, i) => [FAELLE[i][0], x.vorschlag, x.tage])).toEqual(FAELLE.map(([name, , soll, , tage]) => [name, soll, tage]))
  })
