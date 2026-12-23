#!/usr/bin/env node
/**
 * Erzeugt die App-Daten der Trainingsbibliothek aus den Rohquellen in
 * `content/library/` (Übungsdatenbank v1.1, Programm-Seed v4).
 *
 *   node scripts/buildLibrary.mjs
 *
 * Ausgabe in `src/data/library/`:
 *   exerciseRegistry.json  — 132 Übungen (128 geliefert, 4 eigene) (Liste: Muster, Gerät, Komplexität …)
 *   exerciseTexts/<KAT>.json — Ausführung in Schritten, Muskeln, Transfer,
 *                            Quellen aus dem Fließtext als Liste
 *   programIndex.json      — Regeln, Vorlagen, Intents, Tests, Planköpfe
 *   plans/<PLAN_ID>.json   — Wochen eines Plans (nachgeladen beim Öffnen)
 *
 * Inhalte werden NICHT umformuliert: der Generator ordnet nur um. Fachliche
 * Prüfung bleibt Sache des Reviews; der Prüffall tests/library.spec.ts sichert
 * die Regelkette (Dosis innerhalb der Methodenregel, Intents, Autonomie).
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const src = join(root, 'content/library')
const out = join(root, 'src/data/library')

const registry = [
  ...JSON.parse(readFileSync(join(src, 'kydon_exercise_registry_128_v1_1.json'), 'utf8')),
  // Eigene Übungen, die in der Lieferung fehlen; die Rohquelle bleibt unverändert.
  ...JSON.parse(readFileSync(join(src, 'kydon_exercise_registry_ergaenzungen.json'), 'utf8')).exercises,
]
const seed = JSON.parse(readFileSync(join(src, 'kydon_program_seed_v4_1.json'), 'utf8'))

/**
 * Fachliche Korrekturen (R11.2, docs/r11/uebungskatalog-pruefung.md). Die
 * Rohquelle bleibt, wie sie geliefert wurde; jede Korrektur steht mit Grund
 * in `kydon_exercise_registry_korrekturen.json`. Ganze Felder tragen den
 * erwarteten alten Wert (`from`), Textstellen den genauen Ausschnitt
 * (`replace`, genau einmal im Feld). Passt etwas nicht mehr — etwa weil eine
 * neue Lieferung die Stelle schon geändert hat —, bricht der Bau ab, statt
 * still etwas anderes zu überschreiben. Kennungen ändert die Liste nie.
 */
const corrections = JSON.parse(readFileSync(join(src, 'kydon_exercise_registry_korrekturen.json'), 'utf8')).corrections
for (const c of corrections) {
  const e = registry.find((x) => x.exercise_id === c.exercise_id)
  if (!e) throw new Error(`Korrektur: Übung ${c.exercise_id} fehlt`)
  if (c.field === 'exercise_id' || !(c.field in e)) throw new Error(`Korrektur ${c.exercise_id}: Feld ${c.field} unzulässig`)
  if ('replace' in c) {
    const v = e[c.field]
    if (typeof v !== 'string' || v.split(c.replace).length !== 2) throw new Error(`Korrektur ${c.exercise_id}.${c.field}: «${c.replace}» nicht genau einmal gefunden`)
    e[c.field] = v.replace(c.replace, () => c.with)
  } else {
    if (JSON.stringify(e[c.field]) !== JSON.stringify(c.from)) throw new Error(`Korrektur ${c.exercise_id}.${c.field}: alter Wert passt nicht`)
    e[c.field] = c.to
  }
}

/**
 * Korrekturen am Programm-Seed (R12.15, docs/r12/sportwissenschaft.md):
 * Quellen und Evidenzhinweise der Methodenregeln. Gleiches Verfahren wie
 * oben — ganzes Feld mit erwartetem altem Wert (`from`), sonst Abbruch.
 * Prüfstatus und Kennung sind gesperrt: «geprüft» trägt nur ein Mensch ein
 * (Regel 11), nie eine Korrekturliste.
 */
const seedCorrections = JSON.parse(readFileSync(join(src, 'kydon_program_seed_korrekturen.json'), 'utf8')).corrections
/**
 * Korrekturen an Einheiten eines Plans (PLN-2): eine Stelle (`week`, `day`,
 * `item` oder `field`) mit erwartetem altem Wert, oder ein Textaustausch in
 * allen Einheiten (`replace`), der mindestens einmal treffen muss.
 */
function correctWeekly(plan, c) {
  if (c.replace != null) {
    const text = JSON.stringify(plan.weekly)
    const part = JSON.stringify(c.replace).slice(1, -1)
    if (!text.includes(part)) throw new Error(`Seed-Korrektur ${c.nr}: «${c.replace}» nicht gefunden`)
    plan.weekly = JSON.parse(text.split(part).join(JSON.stringify(c.with).slice(1, -1)))
    return
  }
  const session = plan.weekly.find((w) => w.week === c.week)?.sessions.find((s) => s.day === c.day)
  const [target, key] = c.item != null ? [session?.items, c.item] : [session, c.field]
  if (!target || JSON.stringify(target[key]) !== JSON.stringify(c.from)) throw new Error(`Seed-Korrektur ${c.nr} ${c.plan_id} W${c.week} ${c.day}: alter Wert passt nicht`)
  // `to: null` streicht eine Position.
  if (c.item != null && c.to === null) target.splice(key, 1)
  else target[key] = c.to
}
const PLAN_FIELDS = ['conflict_guard_notes', 'blocks', 'methods', 'evidence', 'method_rule_ids', 'version']

for (const c of seedCorrections) {
  if (c.plan_id != null && (c.week != null || c.replace != null)) {
    const plan = seed.plans.find((x) => x.plan_id === c.plan_id)
    if (!plan) throw new Error(`Seed-Korrektur ${c.nr}: Plan ${c.plan_id} fehlt`)
    correctWeekly(plan, c)
    continue
  }
  // Ziel: eine Methodenregel (`rule_id`) oder ein Test des Katalogs (`test_id`,
  // R12.15 M1) oder ein Plan (`plan_id`). Für Tests sind nur die
  // Messfehlerangaben änderbar, für Pläne die Felder in `PLAN_FIELDS`.
  const isTest = c.test_id != null
  const isPlan = c.plan_id != null
  const r = isPlan ? seed.plans.find((x) => x.plan_id === c.plan_id) : isTest ? seed.test_catalog.find((x) => x.test_id === c.test_id) : seed.method_rules.find((x) => x.rule_id === c.rule_id)
  const id = c.plan_id ?? c.test_id ?? c.rule_id
  if (!r) throw new Error(`Seed-Korrektur ${c.nr}: ${isPlan ? 'Plan' : isTest ? 'Test' : 'Regel'} ${id} fehlt`)
  const allowed = isPlan ? PLAN_FIELDS.includes(c.field) : isTest ? ['typical_error', 'measurement_error_note'].includes(c.field) : !['rule_id', 'method_id', 'review_status'].includes(c.field)
  if (!allowed || !(c.field in r)) throw new Error(`Seed-Korrektur ${c.nr}: Feld ${c.field} unzulässig`)
  if (JSON.stringify(r[c.field]) !== JSON.stringify(c.from)) throw new Error(`Seed-Korrektur ${c.nr} ${id}.${c.field}: alter Wert passt nicht`)
  r[c.field] = c.to
}

const LINK = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g

/** Fließtext ohne Markdown-Links plus die Links als Quellenliste. */
function splitLinks(text) {
  const sources = []
  const plain = String(text ?? '').replace(LINK, (_, label, url) => {
    sources.push({ label: label.trim(), url })
    return label.trim()
  })
  return { text: plain.replace(/\(\s*(,\s*)*\)/g, '').replace(/\s+([.,;])/g, '$1').trim(), sources }
}

/** «1) … 2) …» → Schritte; Rest nach «Technikpunkte:»/«Häufige Fehler:» gesondert. */
function splitExecution(text) {
  const t = String(text ?? '')
  const cut = (label) => {
    const i = t.indexOf(label)
    return i < 0 ? null : i
  }
  const tech = cut('Technikpunkte:')
  const err = cut('Häufige Fehler:')
  const end = Math.min(...[tech, err, t.length].filter((x) => x != null))
  const steps = t.slice(0, end).split(/\s*\d+\)\s+/).map((s) => s.trim()).filter(Boolean)
  const slice = (from, to) => (from == null ? '' : t.slice(from, to ?? t.length).replace(/^[^:]+:\s*/, '').trim())
  return {
    steps,
    cues: slice(tech, err != null && err > (tech ?? -1) ? err : undefined),
    errors: slice(err),
  }
}

/**
 * Übungen in zwei Teilen: die Liste (Name, Muster, Gerät, Komplexität … —
 * alles, was Filter und Ersatz brauchen) und die Texte je Kategorie
 * (Ausführung, Muskeln, Transfer, Quellen), nachgeladen erst im Detail.
 * Zusammen wären es ≈ 250 KB in einem Baustein (Grenze: tests/loading.spec.ts).
 */
const exercises = registry.map((e) => ({
  id: e.exercise_id,
  name: e.name,
  category: e.category_id,
  section: e.section_title,
  patterns: e.movement_patterns,
  equipment: e.equipment_ids,
  complexity: e.technical_complexity,
  coachGate: e.coach_gate,
  loadTypes: e.load_types,
  parameters: e.allowed_parameters,
  caution: e.caution_tags,
  regressions: e.regression_options,
  progressions: e.progression_options,
  transferDefault: e.transfer_default,
}))

// v4.1: Sporttransfer je Übung — aus Bewegungsmustern abgeleitet, EXTRAPOLATED und ungeprüft.
const transferOf = new Map((seed.exercise_sport_transfer ?? []).map((x) => [x.exercise_id, x]))

const textsByCategory = {}
for (const e of registry) {
  const transfer = splitLinks(e.transfer)
  const exec = splitExecution(e.execution)
  ;(textsByCategory[e.category_id] ??= {})[e.exercise_id] = {
    steps: exec.steps,
    cues: exec.cues,
    errors: exec.errors,
    muscles: e.muscles,
    abilities: e.abilities,
    sportsNote: e.sports,
    transfer: transfer.text,
    sources: transfer.sources,
    sportTransfer: transferOf.has(e.exercise_id) ? { sports: transferOf.get(e.exercise_id).sports, evidence: transferOf.get(e.exercise_id).evidence, status: transferOf.get(e.exercise_id).status } : null,
  }
}

const planHead = (p) => {
  const { weekly, ...head } = p
  return {
    ...head,
    sessionCount: weekly.reduce((n, w) => n + w.sessions.length, 0),
    reducedWeeks: weekly.filter((w) => w.reduced).map((w) => w.week),
    // Stufe als Kennung: `level` ist Text und wird übersetzt, die Einordnung
    // darf nicht am deutschen Wort hängen.
    levelClass: String(head.level ?? '').startsWith('Einsteiger') ? 'beginner' : 'advanced',
  }
}

const index = {
  version: seed.version,
  generated: seed.generated,
  methodRules: seed.method_rules,
  sessionTemplates: seed.session_templates,
  intents: seed.exercise_intent_vocabulary,
  conflictRules: seed.conflict_rules,
  progressionRules: seed.progression_rules,
  retestRules: seed.retest_rules,
  fuelRules: seed.fuel_rules,
  sportIdMap: seed.sport_id_map,
  sportDecisions: seed.sport_decisions,
  tests: seed.test_catalog,
  plans: seed.plans.map(planHead),
}

rmSync(join(out, 'plans'), { recursive: true, force: true })
mkdirSync(join(out, 'plans'), { recursive: true })
rmSync(join(out, 'exerciseTexts'), { recursive: true, force: true })
mkdirSync(join(out, 'exerciseTexts'), { recursive: true })
for (const [cat, texts] of Object.entries(textsByCategory)) writeFileSync(join(out, 'exerciseTexts', `${cat}.json`), JSON.stringify(texts))
writeFileSync(join(out, 'exerciseRegistry.json'), JSON.stringify(exercises))
writeFileSync(join(out, 'programIndex.json'), JSON.stringify(index))
for (const p of seed.plans) writeFileSync(join(out, 'plans', `${p.plan_id}.json`), JSON.stringify(p.weekly))

console.log(`${corrections.length} Korrekturen, ${seedCorrections.length} Seed-Korrekturen, ${exercises.length} Übungen, ${index.plans.length} Pläne, ${index.methodRules.length} Regeln, ${index.tests.length} Tests`)
