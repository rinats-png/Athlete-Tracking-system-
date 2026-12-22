import type { DisciplineTest } from './sportProfiles'

/**
 * Zuordnungen aus der Mastertabelle v2 des Auftraggebers (160 Tests).
 *
 * WAS HIER STEHT: Tests, die die Mastertabelle v2 einer Disziplin zuordnet,
 * die sie dort noch nicht hatten — die fünfzehn Tests, die bis dahin keiner
 * Disziplin angehörten, und die neuen Feldtests.
 *
 * WARUM ALLES ALS ZUSATZTEST: Die Tabelle nennt einige davon als Kerntest.
 * Ein neuer Kerntest verändert für jeden Athleten dieser Disziplin, was ein
 * vollständiges Profil ist, und verlängert die Testbatterie des Testtags —
 * ein bestehendes Profil würde über Nacht unvollständig, ohne dass sich am
 * Athleten etwas geändert hat. Die Rolle aus der Tabelle steht deshalb im
 * `documentLabel`; das Hochstufen zum Kerntest ist eine eigene Entscheidung
 * je Disziplin.
 *
 * HOCHSTUFUNG (Entscheidung des Auftraggebers, 28.10.2026): Profile mit
 * weniger als sechs Kerntests werden ergänzt, weil der KYDON-Coach die
 * Kerntests als Pflichttests nutzt (höchstens sechs, `coachSettings.ts`).
 * Ergänzt wird nur, was die Tabelle für GENAU DIESE Disziplin als «Kern»
 * nennt — siehe `PROMOTED_CORE` unten. Eine «Zusatz»-Nennung, eine Ergänzung
 * mit eigenem Grund oder eine Nennung der Testbibliothek reicht nicht: dort
 * sagt die Quelle selbst, dass der Test das Profil nicht trägt.
 *
 * Eigene Datei, weil die Herkunft eine andere ist als die der ursprünglichen
 * Disziplinen — wer fragt, woher eine Zuordnung stammt, liest es hier ab.
 * Nur Typen werden importiert, sonst liefe der Import im Kreis
 * (siehe `sportProfilesAdditions.ts`).
 */

const v2 = (slug: string, tableRole: 'Kern' | 'Zusatz', core = false): DisciplineTest => ({
  slug,
  role: core ? 'core' : 'optional',
  provenance: 'master_table',
  documentLabel: `Mastertabelle v2 (${tableRole})`,
})

/** Disziplin → Zuordnungen. Schlüssel sind Disziplin-Kennungen. */
const RAW: Record<string, [string, 'Kern' | 'Zusatz'][]> = {}

function add(slug: string, core: string[], optional: string[]): void {
  for (const id of core) (RAW[id] ??= []).push([slug, 'Kern'])
  for (const id of optional) (RAW[id] ??= []).push([slug, 'Zusatz'])
}

// --- Tests, die bis zur Mastertabelle v2 keiner Disziplin angehörten ------
add('row_500m', ['rowing'], ['functional_fitness', 'hyrox', 'mma', 'wrestling'])
add('hyrox_half_sim', ['hyrox'], ['functional_fitness', 'ocr'])
add('gpp_circuit', ['general_fitness'], ['functional_fitness', 'firefighter', 'police', 'ems'])
add('hr_recovery_60s', [], ['boxing', 'judo', 'mma', 'muay_thai', 'football', 'basketball', 'special_forces'])
add('clean_1rm', [], ['functional_fitness', 'rugby', 'sprint_athletics', 'long_jump', 'wrestling'])
add('snatch_1rm', [], ['functional_fitness'])
add('weighted_pull_up_1rm', ['special_forces'], ['judo', 'bjj', 'wrestling', 'mma', 'military', 'firefighter', 'ocr'])
add('strength_5rm', [], ['powerlifting', 'rugby', 'military', 'police'])
add('strength_3rm', [], ['powerlifting', 'rugby'])
add('strength_10rm', [], ['general_fitness', 'functional_fitness', 'powerlifting'])
add('opener_simulation', [], ['powerlifting'])
add('bear_complex', [], ['functional_fitness', 'special_forces', 'military', 'mma'])
add('row_30s_power', [], ['rowing', 'functional_fitness', 'hyrox'])
add('illinois_agility', ['football', 'rugby'], ['basketball', 'handball', 'police', 'ju_jutsu', 'kickboxing'])
add('murph', [], ['functional_fitness', 'special_forces', 'military', 'ocr'])

// --- Neue Feldtests (testCatalogFieldV2.ts) --------------------------------
// «Hockey» und «Kugelstossen/Kraft» stehen in der Tabelle, sind aber keine
// Disziplinen der App; diese Nennungen entfallen. `run_6min_mas` heisst hier
// `run_5min_mas` (Begründung in testCatalogFieldV2.ts). BOLT, Knee-to-Wall
// und Y-Balance stehen nicht als Tests im Katalog und deshalb nicht hier.
add('critical_speed_run', ['run_1500m', 'run_5k_discipline', 'run_10k_discipline', 'hyrox'], ['run_800m', 'half_marathon', 'marathon', 'triathlon_sprint', 'triathlon_olympic', 'special_forces'])
add('run_3min_all_out', ['run_800m'], ['run_1500m', 'run_5k_discipline', 'hyrox', 'functional_fitness', 'football', 'rugby', 'mma', 'boxing'])
add('run_5min_mas', ['run_1500m', 'football'], ['run_800m', 'run_5k_discipline', 'run_10k_discipline', 'hyrox', 'rugby', 'handball', 'military', 'police'])
add('bronco_shuttle_1200m', ['rugby'], ['football', 'basketball', 'handball', 'functional_fitness', 'hyrox', 'mma', 'wrestling', 'military', 'special_forces'])
add('ift_30_15', ['football', 'handball', 'basketball'], ['rugby', 'cricket', 'volleyball', 'boxing', 'mma', 'judo', 'karate', 'taekwondo', 'special_forces'])
add('vt1_talk_test', ['ultramarathon', 'triathlon_ironman'], ['run_10k_discipline', 'half_marathon', 'marathon', 'trail_running', 'triathlon_70_3', 'gravel', 'road_race', 'hyrox'])
add('ruffier_dickson_test', [], ['general_fitness', 'police', 'firefighter', 'ems', 'boxing', 'judo'])
add('margaria_kalamen_stair', ['firefighter', 'ems'], ['boxing', 'kickboxing', 'muay_thai', 'mma', 'wrestling', 'judo', 'rugby', 'football', 'sprint_athletics', 'police'])
add('flying_sprint_20m', ['sprint_athletics', 'run_800m'], ['long_jump', 'run_1500m', 'football', 'rugby', 'cricket', 'basketball', 'handball'])
add('drop_jump_rsi', ['sprint_athletics', 'long_jump', 'volleyball'], ['run_800m', 'run_1500m', 'run_5k_discipline', 'run_10k_discipline', 'marathon', 'trail_running', 'basketball', 'football', 'handball', 'karate', 'taekwondo', 'fencing', 'boxing'])
add('five_bound_test', ['long_jump'], ['sprint_athletics', 'run_800m', 'run_1500m', 'trail_running', 'football', 'rugby', 'basketball', 'handball', 'karate', 'taekwondo', 'fencing'])
add('bosco_jump_60s', [], ['judo', 'wrestling', 'mma', 'kickboxing', 'muay_thai', 'taekwondo', 'karate', 'volleyball', 'basketball', 'sprint_athletics', 'mtb', 'functional_fitness'])
add('seated_med_ball_throw', ['boxing', 'handball'], ['kickboxing', 'muay_thai', 'mma', 'wrestling', 'judo', 'karate', 'basketball', 'rugby', 'cricket', 'volleyball', 'general_fitness', 'military', 'police'])
add('plyo_push_up_10s', ['boxing', 'kickboxing', 'karate'], ['muay_thai', 'mma', 'judo', 'wrestling', 'ju_jutsu', 'pencak_silat', 'handball', 'rugby', 'general_fitness', 'special_forces'])
add('wall_sit_hold', ['trail_running'], ['ultramarathon', 'marathon', 'half_marathon', 'run_10k_discipline', 'mtb', 'gravel', 'road_race', 'rowing', 'hyrox', 'general_fitness', 'fencing', 'wrestling'])
add('pistol_squat_test', ['general_fitness'], ['functional_fitness', 'trail_running', 'ocr', 'karate', 'taekwondo', 'kickboxing', 'muay_thai', 'fencing', 'pencak_silat', 'football', 'basketball', 'volleyball', 'special_forces'])
add('dips_max_reps', [], ['functional_fitness', 'general_fitness', 'ocr', 'boxing', 'mma', 'wrestling', 'judo', 'bjj', 'powerlifting', 'military', 'special_forces', 'firefighter'])
add('inverted_row_max_reps', ['rowing'], ['general_fitness', 'freestyle', 'backstroke', 'judo', 'bjj', 'wrestling', 'police', 'ems'])
add('copenhagen_adductor_hold', ['football'], ['rugby', 'handball', 'basketball', 'cricket', 'sprint_athletics', 'taekwondo', 'karate', 'kickboxing', 'muay_thai', 'mma', 'bjj'])
add('single_leg_hamstring_bridge', ['football', 'sprint_athletics'], ['rugby', 'basketball', 'handball', 'cricket', 'long_jump', 'run_800m', 'run_1500m', 'run_5k_discipline', 'trail_running', 'mma', 'bjj', 'wrestling'])
add('sandbag_lunges_100m', ['hyrox'], ['functional_fitness', 'ocr', 'military', 'special_forces', 'firefighter'])
add('burpee_test_3min', ['general_fitness', 'mma', 'kickboxing'], ['boxing', 'muay_thai', 'judo', 'wrestling', 'bjj', 'ju_jutsu', 'karate', 'taekwondo', 'functional_fitness', 'hyrox', 'ocr', 'military', 'police', 'firefighter', 'special_forces', 'rugby'])
add('sprawl_test_60s', ['mma', 'wrestling'], ['bjj', 'judo', 'ju_jutsu', 'boxing', 'kickboxing', 'muay_thai', 'police', 'special_forces'])
add('casualty_drag_20m', ['firefighter', 'ems'], ['police', 'military', 'special_forces'])
add('shuttle_4x10m', ['firefighter', 'ems', 'police'], ['military', 'special_forces', 'general_fitness', 'basketball', 'handball', 'football', 'volleyball', 'boxing', 'ju_jutsu'])
// Tabelle Nr. 91 (Zusatz) — im Katalog der Feldtest, weil die Tabelle «Smartphone-Video
// oder Kraftmessplatte» nennt; die Messsystem-Variante steht bei Karate
// (Katalog-Vorschlag A1, freigegeben 27.10.2026).
add('fv_profile_jump', [], ['football', 'basketball', 'sprint_athletics', 'karate'])

/**
 * Zum Kerntest hochgestufte Zuordnungen (Entscheidung des Auftraggebers vom
 * 28.10.2026, «Pflichttests»). Regel, ohne Ausnahme:
 *  1. nur Profile mit weniger als sechs Kerntests;
 *  2. nur Tests, die diese Tabelle für genau diese Disziplin als «Kern»
 *     nennt (Beleg: der `add`-Aufruf oben, erste Liste) — die Rolle steht
 *     weiter im `documentLabel` («Mastertabelle v2 (Kern)»);
 *  3. nur Feldtests (kein Kerntest, den nur ein Labor durchführen kann);
 *  4. höchstens bis sechs Kerntests; gibt es mehr Kandidaten als Plätze,
 *     entscheidet die Reihenfolge der Tabelle (Reihenfolge der `add`-Aufrufe).
 *     Die übrigen bleiben Zusatztests und stehen in
 *     `docs/trainingsbibliothek.md` («KYDON-Coach»).
 * 800 m und 1500 m (Auftrag «Kerntests 800 m und 1500 m», 28.10.2026): ihr
 * Kernsatz stammt aus dem Sportarten-Entscheid v4 (Gesamtmaster v3, Kap.
 * 8.1/8.2, vier Tests) und bleibt unverändert vorn; dahinter stehen nach
 * derselben Regel die «Kern»-Nennungen der Tabelle — 800 m:
 * `run_3min_all_out`, `flying_sprint_20m`; 1500 m: `critical_speed_run`,
 * `run_5min_mas`. Damit sind beide bei sechs. Einen eigenen 800-m- oder
 * 1500-m-Zeitlauf als Test nennt die Tabelle nicht (1500 m kommt nur als
 * Teilstrecke von `critical_speed_run` vor); deshalb gibt es keinen.
 * `tests/sportProfilesCore.spec.ts` hält Regel und Liste fest.
 */
export const PROMOTED_CORE: Record<string, string[]> = {
  boxing: ['seated_med_ball_throw'],
  karate: ['plyo_push_up_10s'],
  general_fitness: ['gpp_circuit', 'pistol_squat_test'],
  run_5k_discipline: ['critical_speed_run'],
  run_10k_discipline: ['critical_speed_run'],
  trail_running: ['wall_sit_hold'],
  ultramarathon: ['vt1_talk_test'],
  triathlon_ironman: ['vt1_talk_test'],
  special_forces: ['weighted_pull_up_1rm'],
  basketball: ['ift_30_15'],
  handball: ['ift_30_15', 'seated_med_ball_throw'],
  volleyball: ['drop_jump_rsi'],
  rugby: ['illinois_agility', 'bronco_shuttle_1200m'],
  long_jump: ['drop_jump_rsi', 'five_bound_test'],
  sprint_athletics: ['flying_sprint_20m', 'drop_jump_rsi'],
  rowing: ['row_500m', 'inverted_row_max_reps'],
  football: ['illinois_agility', 'run_5min_mas', 'ift_30_15', 'copenhagen_adductor_hold'],
  run_800m: ['run_3min_all_out', 'flying_sprint_20m'],
  run_1500m: ['critical_speed_run', 'run_5min_mas'],
}

/** Die Rolle, die die Mastertabelle v2 einem Test in einer Disziplin gibt (für die Prüfung). */
export function masterV2Role(disciplineId: string, slug: string): 'Kern' | 'Zusatz' | null {
  return RAW[disciplineId]?.find(([s]) => s === slug)?.[1] ?? null
}

/**
 * Die Tests einer Disziplin aus der Mastertabelle v2 (Zusatztests, die
 * hochgestuften als Kerntests), ohne die, die sie schon führt — eine Zuordnung zweimal hiesse, derselbe Test zählte
 * doppelt.
 */
export function masterV2Tests(disciplineId: string, existing: DisciplineTest[]): DisciplineTest[] {
  const have = new Set(existing.map((t) => t.slug))
  const out: DisciplineTest[] = []
  for (const [slug, role] of RAW[disciplineId] ?? []) {
    if (have.has(slug)) continue
    have.add(slug)
    out.push(v2(slug, role, role === 'Kern' && (PROMOTED_CORE[disciplineId] ?? []).includes(slug)))
  }
  for (const { slug, reason, disciplines } of ADDED) {
    if (disciplines.includes(disciplineId) && !have.has(slug)) out.push({ slug, role: 'optional', provenance: 'addition', reason })
  }
  return out
}

/**
 * Später hinzugekommen, NICHT aus der Tabelle: dort steht kein 505-Test. Er
 * steht nur bei Sportarten mit schnellen Wenden, als Zusatztest mit Grund.
 */
const ADDED: { slug: string; reason: string; disciplines: string[] }[] = [
  {
    slug: 'agility_505',
    reason: 'Richtungswechsel je Bein getrennt gemessen; der Sprint geradeaus zeigt Wenden nicht. Eigene Zuordnung, ohne Norm.',
    disciplines: ['football', 'basketball', 'handball', 'rugby', 'volleyball', 'cricket'],
  },
]

/** Alle Disziplin-Kennungen, die hier vorkommen — für die Prüfung. */
export const MASTER_V2_DISCIPLINE_IDS = Object.keys(RAW)
