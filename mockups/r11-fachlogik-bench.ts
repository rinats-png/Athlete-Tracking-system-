/**
 * R11.7 – Fachlogik bei grossen Beständen (Messung, keine Prüfung).
 *
 * Läuft in Node, ungedrosselt, Minimum aus fünf (Start: drei) Läufen.
 * Bündeln und ausführen:
 *   npx esbuild mockups/r11-fachlogik-bench.ts --bundle --platform=node --format=esm \
 *     --alias:@=./src --outfile=/tmp/r11-fachlogik.mjs && node /tmp/r11-fachlogik.mjs > fachlogik.json
 * Ergebnisse: design/redesign/r11/performance/fachlogik-{vorher,nachher}.json
 */
import { buildPerfData, PERF_END_DAY } from '../tests/perfData'
import { parseStoredData } from '@/lib/store/schema'
import { exerciseSummary, setsPerMuscle, e1rmHistory, blockCompare } from '@/domain/training'
import { acuteChronic, completeness, weightTrend } from '@/domain/diary'
import { cockpitSignals, cockpitOverview } from '@/domain/cockpit'
import { loadSummary } from '@/domain/load'
import { runInsights } from '@/domain/insightEngine'
import { athleteToday } from '@/domain/performanceView'
import { weekMinutes, weekStrip } from '@/domain/weekStrip'
const min = (f: () => unknown, n = 5) => { let best = Infinity; for (let i = 0; i < n; i++) { const t = performance.now(); f(); best = Math.min(best, performance.now() - t) } return Math.round(best * 10) / 10 }
const out: Record<string, Record<string, number>> = {}
for (const n of [100, 1000, 2600, 5000, 10000]) {
  const { data } = buildPerfData({ workouts: n })
  const a = data.athletes[0]
  const json = JSON.stringify(data)
  const today = PERF_END_DAY
  const asOf = new Date(`${today}T12:00:00Z`)
  const summary = exerciseSummary(a.workouts).slice(0, 12)
  const row: Record<string, number> = {}
  row['JSON.parse + Schema (Start)'] = min(() => parseStoredData(JSON.parse(json)), 3)
  row['JSON.stringify (Schreiben)'] = min(() => JSON.stringify(data))
  row['exerciseSummary'] = min(() => exerciseSummary(a.workouts))
  row['e1rmHistory ×12'] = min(() => summary.forEach((s) => e1rmHistory(a.workouts, s.exerciseKey)))
  row['blockCompare ×12'] = min(() => summary.forEach((s) => blockCompare(a.workouts, s.exerciseKey, today)))
  row['setsPerMuscle'] = min(() => setsPerMuscle(a.workouts, today, 7))
  row['acuteChronic + weightTrend + completeness'] = min(() => { acuteChronic(a.diary, today); weightTrend(a.diary, today); completeness(a.diary, today, 14) })
  row['cockpitSignals + cockpitOverview'] = min(() => { cockpitSignals(a.diary, a.workouts, a.cockpit, today); cockpitOverview(a.diary, today) })
  row['loadSummary'] = min(() => loadSummary(a.diary, today))
  row['athleteToday'] = min(() => athleteToday({ profile: a.profile, results: a.results, workouts: a.workouts }, asOf))
  row['weekStrip + weekMinutes'] = min(() => { weekStrip(today, null, a.workouts.map((w) => w.day)); weekMinutes(today, a.workouts) })
  row['runInsights'] = min(() => runInsights({ today, axes: [], results: a.results, assessments: a.assessments, profile: { sex: 'male', birthDate: a.profile.birthDate }, diary: a.diary, workouts: a.workouts, decisions: [], observations: [], meals: [], nutrition: a.nutrition, can: () => true }, []))
  out[n] = row
  console.error(n, JSON.stringify(row))
}
console.log(JSON.stringify(out, null, 2))
