import { expect, test } from '@playwright/test'
import { computeRunMetrics } from '../src/domain/runMetrics'
import { findFinding } from '../src/domain/runFinding'
import type { StoredActivity } from '../src/lib/store/localStore'
import de from '../src/i18n/de.extra.json' with { type: 'json' }
import en from '../src/i18n/en.extra.json' with { type: 'json' }
import da from '../src/i18n/da.extra.json' with { type: 'json' }
import es from '../src/i18n/es.extra.json' with { type: 'json' }
import fr from '../src/i18n/fr.extra.json' with { type: 'json' }
import nb from '../src/i18n/nb.extra.json' with { type: 'json' }
import nl from '../src/i18n/nl.extra.json' with { type: 'json' }
import sv from '../src/i18n/sv.extra.json' with { type: 'json' }

// Restprüfung zum Korrekturzweig: K1–K4.

const tag = (n: number) => new Date(Date.parse('2026-01-05T00:00:00Z') + n * 86_400_000).toISOString().slice(0, 10)
const run = (n: number, km: number | null) => ({ id: `${n}`, source: 'strava', day: tag(n), startedAt: `${tag(n)}T08:00:00Z`, hour: 8, sport: 'run', name: 'Lauf', distanceM: km == null ? null : km * 1000, movingS: (km ?? 10) * 360, elapsedS: (km ?? 10) * 360, avgHr: 140, maxHr: 180, elevM: 0, gear: null, calories: null, cadence: null }) as StoredActivity
const block = (ab: number, len: number, km: number) => Array.from({ length: len }, (_, i) => run(ab + i, km))

test('K1: beide Rechnungen gelten für denselben Tag', () => {
  // Ein offener Tag weit zurück, danach alles belegt; heute nach drei belegten Ruhetagen.
  const acts = [...block(0, 30, 10), ...block(31, 200, 10)]
  const m = computeRunMetrics(acts, { now: tag(234), restDays: new Set([tag(231), tag(232), tag(233)]) })!
  expect(m.formOld).toBe(false)
  expect(m.form).not.toBeNull()
})

test('K2/K3: ist das Ergebnis nur durch die Lücke so, gibt es weder Zahl noch Befund', () => {
  const m = computeRunMetrics([...block(0, 40, 20), ...block(85, 35, 20)], { now: tag(119) })!
  expect([m.loadGap, m.formOld, m.form, m.ramp]).toEqual([0, true, null, null])
  expect(findFinding(m).kind).not.toBe('overload')
})

test('Lauf ohne Strecke: die Woche ist kein Vergleich', () => {
  const acts = [run(0, 40), run(7, 40), run(14, 40), run(15, null), run(21, 40), run(28, 1)]
  const m = computeRunMetrics(acts, { now: tag(28) })!
  expect(m.weeklyGoal).toBeNull()
})

test('K4: die Texte zur Prognose nennen auch das Rennen, in allen Sprachen', () => {
  const race: Record<string, RegExp> = { de: /Rennen/, en: /race/i, da: /løb|konkurrence/i, es: /carrera|competición/i, fr: /course/i, nb: /konkurranse|løp/i, nl: /wedstrijd/i, sv: /tävling|lopp/i }
  for (const [lang, d] of Object.entries({ de, en, da, es, fr, nb, nl, sv })) {
    const runs = (d as unknown as { runs: { dash: { pred: { sub: string } }; insight: { progress: { text: string }; race: { text: string } } } }).runs
    for (const text of [runs.dash.pred.sub, runs.insight.progress.text, runs.insight.race.text]) expect(text, `${lang}: ${text}`).toContain('150')
    expect(runs.dash.pred.sub, lang).toMatch(race[lang])
  }
})
