import { expect, test } from '@playwright/test'
import { INSIGHT_RULES } from '../src/domain/insightEngine'
import { OBSERVATIONS } from '../src/data/observations'
import { DECISION_TRIGGERS, storedDataSchema } from '../src/lib/store/schema'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { SERIES_AREAS } from '../src/domain/syncRecords'
import { SENSITIVE_DECISION_TRIGGERS, SENSITIVE_DIARY_FIELDS, SENSITIVE_INSIGHT_RULES, SENSITIVE_OBSERVATION_KEYS, athleteWithoutSensitive } from '../src/domain/sensitiveData'
import { stripSeries } from '../src/lib/supabase/series'
import { FELDER } from './abgleichFelder'

/**
 * Kein Feld geht unbemerkt ins Konto (Befund 8 aus
 * docs/sprint/GEGENPRUEFUNG-ABGLEICH.md).
 *
 * Die Felder kommen aus dem Schema selbst, die Einordnung steht in
 * `abgleichFelder.ts`. Ein neues Feld ohne Einordnung lässt den ersten
 * Prüffall scheitern; eines, das anders behandelt wird als eingeordnet, den
 * zweiten. Dasselbe für Werte, deren NAME schon etwas über die Gesundheit sagt.
 */

type Node = { shape: Record<string, Node>; def: { type: string; element: Node; innerType: Node; in: Node; valueType: Node; options: Node[] } }

/** Alle Blätter des Schemas als Pfade: `[]` = Liste, `{}` = frei benannte Schlüssel. */
function paths(node: Node, at = ''): string[] {
  const { def } = node
  if (def.type === 'object') return Object.entries(node.shape).flatMap(([k, v]) => paths(v, at ? `${at}.${k}` : k))
  if (def.type === 'array') return paths(def.element, `${at}[]`)
  if (def.type === 'record') return paths(def.valueType, `${at}{}`)
  if (def.type === 'union') return def.options.flatMap((o) => paths(o, at))
  if (def.type === 'tuple') return [`${at}[]`]
  const inner = def.innerType ?? def.in
  return inner ? paths(inner, at) : [at]
}

const SCHEMA = [...new Set(paths(storedDataSchema as unknown as Node).filter((p) => p.startsWith('athletes[].')).map((p) => p.slice('athletes[].'.length)))]

const listed = (kind: 'geht' | 'nah' | 'bleibt') => Object.entries(FELDER).flatMap(([parent, f]) => (f[kind]?.split(' ') ?? []).map((name) => (parent ? `${parent}.${name}` : name)))

/** Angaben, an denen eine Einordnung hängt: hier die harmlosen, damit die Einträge selbst stehen bleiben. */
const HARMLESS: Record<string, string> = { 'observations[].key': 'y_balance_composite', 'insightState[].ruleId': 'stale_test', 'decisions[].trigger': 'plateau', 'decisions[].metric.kind': 'test', 'trainingBlocks[].eintrag{}': 'k1' }

/** Ein Athlet, an dem jedes Feld gesetzt ist. */
function filled(): StoredAthlete {
  const root: Record<string, unknown> = {}
  for (const path of SCHEMA) {
    const steps = path.replaceAll('[]', '.0').replaceAll('{}', '.k').split('.')
    let at: Record<string, unknown> = root
    steps.forEach((step, i) => {
      if (i === steps.length - 1) {
        if (typeof at[step] !== 'object') at[step] = HARMLESS[path] ?? 7
      } else {
        if (typeof at[step] !== 'object') at[step] = steps[i + 1] === '0' ? [] : {}
        at = at[step] as Record<string, unknown>
      }
    })
  }
  return root as unknown as StoredAthlete
}

const read = (from: unknown, path: string): unknown => path.replaceAll('[]', '.0').replaceAll('{}', '.k').split('.').reduce<unknown>((v, step) => (v as Record<string, unknown> | undefined | null)?.[step], from)

test('jedes Feld eines Athleten ist eingeordnet', () => {
  const known = [...listed('geht'), ...listed('nah'), ...listed('bleibt')]
  expect(SCHEMA.length).toBeGreaterThan(600)
  expect(SCHEMA.filter((p) => !known.includes(p)), 'neue Felder: in tests/abgleichFelder.ts einordnen').toEqual([])
  expect(known.filter((p) => !SCHEMA.includes(p)), 'gibt es nicht mehr').toEqual([])
  expect(known.length).toBe(new Set(known).size)
})

test('was ohne Einwilligung das Gerät verlässt, entspricht der Einordnung', () => {
  const athlete = filled()
  const shaped = athleteWithoutSensitive(athlete)
  const document = stripSeries(shaped)
  // Zeitreihen gehen als Zeilen, alles andere im Dokument.
  const sent = Object.assign({}, document, Object.fromEntries(SERIES_AREAS.map((area) => [area, shaped[area]])))
  const empty = (v: unknown) => v == null || v === false
  expect(listed('nah').filter((p) => !empty(read(sent, p))), 'gesundheitsnah und ginge trotzdem mit').toEqual([])
  expect(listed('bleibt').filter((p) => !empty(read(sent, p))), 'bliebe nicht auf dem Gerät').toEqual([])
  expect(listed('geht').filter((p) => read(sent, p) !== read(athlete, p)), 'ginge verloren').toEqual([])
  // Mit Einwilligung bleibt nur, was nie hochgeht.
  const all = Object.assign({}, stripSeries(athlete), Object.fromEntries(SERIES_AREAS.map((area) => [area, athlete[area]])))
  expect(listed('nah').filter((p) => empty(read(all, p)))).toEqual([])
  expect(listed('bleibt').filter((p) => !empty(read(all, p)))).toEqual([])
})

test('Kennungen, die selbst etwas über die Gesundheit sagen, sind eingeordnet', () => {
  /** Je Verzeichnis die Kennungen, die NICHTS über die Gesundheit sagen. Neue gehören hierher oder in `domain/sensitiveData.ts`. */
  const harmless = {
    insights: ['add_profile_data', 'benchmark_gap', 'combat_round_decay', 'data_incomplete', 'decision_review_due', 'deepen_axis', 'durability_improved', 'durability_worsened', 'fueling_below_plan', 'hyrox_run_decay', 'hyrox_station_slower', 'load_spike_review', 'measure_missing_axis', 'measurement_quality_low', 'performance_pr', 'performance_regression', 'stale_test', 'weight_rate_outside_target'],
    triggers: ['weight_change_fast', 'adherence_low', 'plateau', 'data_thin', 'test_result', 'competition', 'other'],
    observations: ['srpe_load_au', 'wbgt_c', 'mip_cm_h2o', 'smo2_percent', 'y_balance_composite', 'fms_total', 'mep_cm_h2o', 'stork_balance_s', 'flamingo_falls', 'sit_and_reach_cm', 'jps_knee_deg', 'stability_index', 'reaction_time_ms', 'fitrosword_response_ms', 'punch_peak_g', 'stroke_rate_spm', 'stroke_length_m', 'index_of_coordination_pct', 'shoulder_er_ir_ratio', 'shoulder_rom_deg', 'body_mass_change_pct', 'sebt_composite_pct', 'ankle_dorsiflexion_deg', 'uq_y_balance_pct', 'shoulder_jps_deg', 'lateral_scapular_slide_cm', 'gps_match_distance_km', 'hsr_distance_m', 'shot_accuracy_football_pct', 'throw_accuracy_handball_pct'],
  }
  expect(INSIGHT_RULES.map((r) => r.id).sort()).toEqual([...harmless.insights, ...SENSITIVE_INSIGHT_RULES].sort())
  expect([...DECISION_TRIGGERS].sort()).toEqual([...harmless.triggers, ...SENSITIVE_DECISION_TRIGGERS].sort())
  expect(OBSERVATIONS.map((o) => o.key).sort()).toEqual([...harmless.observations, ...SENSITIVE_OBSERVATION_KEYS].sort())
  // Woran sich eine Entscheidung misst, kann ein Tagesfeld sein: dieselbe Liste wie im Tagebuch.
  expect(FELDER['diary[]'].nah!.split(' ').sort()).toEqual([...SENSITIVE_DIARY_FIELDS].sort())
})
