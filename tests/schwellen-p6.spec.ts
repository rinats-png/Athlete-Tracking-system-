import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { TFunction } from 'i18next'
import { TRAINING_RULES } from '../src/data/trainingRules'
import { blocksFor } from '../src/domain/trainingPlan'
import { exportPlan, importPlan, type ImportContext } from '../src/domain/planFile'
import { createOwnBlock } from '../src/domain/trainingBlock'
import { blockText } from '../src/features/plan/planText'
import { allEmphasis } from '../src/domain/emphasis'
import { PROGRESSION_RULES } from '../src/data/progressionRules'
import { recentLastSets } from '../src/domain/progression'
import { findFinding } from '../src/domain/runFinding'
import type { RunMetrics } from '../src/domain/runMetrics'
import { FORMULA_REGISTRY } from '../src/domain/formulaRegistry'

/** Schwellenvorschläge, Paket 6 (docs/forschung/schwellen/vorschlaege.md). */

const LANGS = ['de', 'en', 'es', 'fr', 'nl', 'sv', 'da', 'nb']

/** Kennzeichnung eigener Regeln. */
const RULE: Record<string, string> = { de: 'KYDON-Regel, nicht wissenschaftlich geprüft:', en: 'KYDON rule, not scientifically reviewed:', es: 'Regla de KYDON, sin revisión científica:', fr: 'Règle KYDON, non vérifiée scientifiquement :', nl: 'KYDON-regel, niet wetenschappelijk getoetst:', sv: 'KYDON-regel, inte vetenskapligt granskad:', da: 'KYDON-regel, ikke videnskabeligt efterprøvet:', nb: 'KYDON-regel, ikke vitenskapelig vurdert:' }

/** Text eines Schlüssels aus Grund- oder Zusatzdatei der Sprache; `undefined`, wenn er fehlt. */
function text(lang: string, key: string): string | undefined {
  for (const file of [`src/i18n/${lang}.json`, `src/i18n/${lang}.extra.json`]) {
    let node: unknown = JSON.parse(readFileSync(file, 'utf8'))
    for (const part of key.split('.')) node = (node as Record<string, unknown> | undefined)?.[part]
    if (typeof node === 'string') return node
  }
  return undefined
}

test.describe('Vorschlag 3: Power ohne Grenze je Satz', () => {
  const power = TRAINING_RULES.find((r) => r.id === 'power_30_70')!
  const t = ((key: string, o?: Record<string, unknown>) => `${key} ${JSON.stringify(o ?? {})}`) as unknown as TFunction
  const stored = { type: 'strength' as const, exerciseKey: null, sets: null, reps: null, maxRepsPerSet: 24, loadTarget: { type: 'percent_1rm' as const, min: 30, max: 70 } }

  test('Regel nennt keine Wiederholungen je Satz mehr', () => {
    expect(power.prescription.repsPerSet).toBeUndefined()
    expect(power.version).toBe('1.1.0')
    expect(power.evidence.limitations.join(' ')).not.toContain('24')
    expect(blocksFor(power)).toMatchObject([{ type: 'strength', sets: null, maxRepsPerSet: null }])
  })

  test('gespeicherter Block zeigt weder die alte Zahl noch 0 Sätze', () => {
    const shown = blockText(stored, t)
    expect(shown).toContain('plan.block.strengthOpen')
    expect(shown).not.toContain('24')
  })

  test('alle Sprachen: neuer Text, keine Grenze je Satz', () => {
    for (const lang of LANGS) {
      expect(text(lang, 'plan.block.strengthMax'), lang).toBeUndefined()
      expect(text(lang, 'plan.block.strengthOpen'), lang).toContain('{{max}} % 1RM')
      expect(text(lang, 'plan.rules.power_30_70.limit0'), lang).not.toContain('24')
    }
  })

  test('Plandatei: alte und neue Power-Einheit bleiben Regeleinheiten', () => {
    const ctx: ImportContext = { newId: () => 'x', now: '2026-10-05T09:00:00.000Z', startDay: '2026-10-05', disciplineId: 'judo', family: 'combat_grappling', trainingAgeYears: 5, mode: 'preview' }
    for (const maxRepsPerSet of [null, 24]) {
      const block = createOwnBlock({ id: 'b', name: 'B', family: 'combat_grappling', disciplineId: 'judo', phase: 'BUILD', weeks: 4, startDay: '2026-10-05', now: ctx.now })
      // Titel an der Regeleinheit: nur die Fassung 2 trägt ihn, dort wird mit der Regel verglichen.
      block.sessions = [{ id: 's', day: 1, weekFrom: 1, weekTo: null, kind: 'rule', title: 'Power', note: '', ruleId: 'power_30_70', ruleVersion: '1.0.0', primaryIntent: 'POWER', evidenceStrength: 'MODERATE', evidenceSpecificity: null, plannedDurationMin: null, highIntensity: false, blocks: [{ ...stored, maxRepsPerSet }], retestMetric: power.retestMetric, coachModified: false, coachModificationReason: null, removed: false }]
      const file = exportPlan(block)
      expect(JSON.parse(file).version).toBe(2)
      const r = importPlan(file, ctx)
      if (!r.ok) throw new Error(r.error)
      expect(r.block.sessions[0], String(maxRepsPerSet)).toMatchObject({ kind: 'rule', ruleId: 'power_30_70' })
    }
  })
})

test.describe('Vorschlag 8: Schwerpunkt ohne Einheiten je Woche', () => {
  test('Fachlogik nennt nur das Zeitfenster zum Nachmessen', () => {
    for (const e of allEmphasis()) expect(Object.keys(e), e.dimension).not.toContain('sessionsPerWeek')
  })

  test('alle Sprachen: kein Umfang, eigene Regel benannt, Messzahl statt Beleg', () => {
    for (const lang of LANGS) {
      const volume = text(lang, 'emphasis.volume')!
      expect(volume.startsWith(RULE[lang]), lang).toBe(true)
      expect(volume, lang).not.toMatch(/Sessions/)
      expect(volume, lang).toContain('{{minWeeks}}')
      expect(volume, lang).toContain('{{maxWeeks}}')
      // «Gut belegt» meinte nur die Zahl der Messungen.
      expect(text(lang, 'emphasis.confidence.high'), lang).not.toMatch(/evidenced|belegt|fundamentado|étayé|onderbouwd|belagt/i)
      for (const level of ['high', 'medium', 'low']) expect(text(lang, `emphasis.confidence.${level}`), lang).not.toBe(undefined)
    }
    expect(text('de', 'emphasis.disclaimer')).toBe('Performance-Empfehlung, keine medizinische oder trainingsplanerische Beratung. Benannt sind nur die Qualitäten der Achse, kein Umfang, keine Übungen, Sätze oder Wiederholungen.')
  })
})

test.describe('Vorschlag 78: 2-für-2 fordert nicht zum Steigern auf', () => {
  test('Register: Studien nur als Grenze genannt, nicht als Beleg', () => {
    const rule = PROGRESSION_RULES.find((r) => r.id === 'two_for_two')!
    const limits = rule.evidence.limitations.join(' ')
    for (const doi of ['10.1371/journal.pone.0354725', '10.7717/peerj.21376']) expect(limits).toContain(doi)
    expect(rule.evidence.sourceIds).toEqual(['nsca_essentials_2016'])
    expect(rule.review.state).toBe('unreviewed')
    expect(rule.version).toBe('1.0.1')
  })

  test('alle Sprachen: keine Frage nach mehr Last, Technik und offene Wirkung genannt', () => {
    const technique: Record<string, string> = { de: 'Technik', en: 'technique', es: 'técnica', fr: 'technique', nl: 'techniek', sv: 'teknik', da: 'teknik', nb: 'teknikk' }
    const effect: Record<string, string> = { de: 'Wirkung', en: 'effect', es: 'efecto', fr: 'effet', nl: 'effect', sv: 'effekt', da: 'effekt', nb: 'effekt' }
    for (const lang of LANGS) {
      expect(text(lang, 'setlog.progression.title'), lang).not.toContain('?')
      expect(text(lang, 'setlog.progression.why'), lang).toContain(technique[lang])
      expect(text(lang, 'setlog.progression.source'), lang).toContain(effect[lang])
      expect(text(lang, 'setlog.progression.source'), lang).toContain('NSCA')
    }
  })
})

test('Vorschlag 78, Nebenfund: ein Drop-Satz ist nicht der letzte Arbeitssatz', () => {
  const set = (n: number, reps: number, kind?: 'warmup' | 'drop') => ({ part: 0, exerciseId: 'X', name: 'X', set: n, reps, weightKg: 100, rir: null, rpe: null, durationS: null, distanceM: null, ...(kind ? { kind } : {}) })
  const blocks = [{ completions: [
    { day: '2026-10-23', sets: [set(1, 8), set(2, 8), set(3, 14, 'drop')] },
    { day: '2026-10-20', sets: [set(1, 12, 'drop')] },
  ] }] as never
  // Ohne Arbeitssatz zählt die Einheit nicht.
  expect(recentLastSets('X', blocks, 2)).toEqual([{ day: '2026-10-23', reps: 8 }])
})

test('Vorschlag 115: alle Sprachen nennen die Dauer-Rechnung als eigene Regel, ohne «kein Multiplikator»', () => {
  for (const lang of LANGS)
    for (const key of ['adapt.manualNote', 'ownAdapt.manualNote']) {
      const note = text(lang, key)!
      expect(note.startsWith(RULE[lang]), `${lang} ${key}`).toBe(true)
      expect(note, `${lang} ${key}`).not.toMatch(/multipli[ckq]|vermenigvuldiger/i)
    }
})

test.describe('Vorschläge 11, 12, 62: Befund zu den Läufen', () => {
  /** Nur die Felder, die `findFinding` liest; ohne Zutat bleibt der Auffangbefund. */
  const metrics = (o: { easy?: boolean; jump?: boolean; hard?: boolean; overload?: boolean; progress?: boolean }): RunMetrics =>
    ({
      intensity: { easyRuns12w: Array(o.easy ? 8 : 0).fill({}), easyAboveZ3: o.easy ? 8 : 0, easyMedianHr: 160, hardSessions12w: o.hard ? 5 : 0, hardAtOrAboveThreshold: o.hard ? 5 : 0 },
      jump: o.jump ? { start: '2026-10-05', km: 40, pct: 100 } : null,
      form: o.overload ? { value: -43, fitness: 30, fatigue: 73 } : null,
      paceAtHr: o.progress ? { deltaSPerKm: -20, runsInBand: 40, bandLo: 140, bandHi: 150 } : null,
      consistency: { hitsLastSix: 0, activeDays: 10 },
      totals: { runs: 10 },
    }) as unknown as RunMetrics

  test('Schutzhinweise stehen vor den anderen Befunden', () => {
    expect(findFinding(metrics({ overload: true, hard: true })).kind).toBe('overload')
    expect(findFinding(metrics({ overload: true, easy: true })).kind).toBe('overload')
    expect(findFinding(metrics({ overload: true, jump: true })).kind).toBe('overload')
    expect(findFinding(metrics({ jump: true, easy: true, hard: true })).kind).toBe('volume_jump')
    expect(findFinding(metrics({ easy: true, hard: true })).kind).toBe('easy_too_hard')
  })

  test('jeder Befund mit eigener Grenze ist ein Hinweis, kein Beleg', () => {
    for (const o of [{ easy: true }, { jump: true }, { hard: true }, { overload: true }, { progress: true }])
      expect(findFinding(metrics(o)).basis, JSON.stringify(o)).toBe('hint')
  })

  test('Register: der Umfangssprung ist eine eigene Regel', () => {
    const f = FORMULA_REGISTRY.find((x) => x.metricKey === 'run_volume_jump')!
    expect(f.source).toBe('provisional')
    expect(f.reference).toBeNull()
    expect(f.note).toContain('Nielsen et al. (2014), J Orthop Sports Phys Ther 44(10):739–747')
  })

  test('alle Sprachen: Grenzen als eigene Regel, Lücke unter 30 km genannt, keine Aussage zur Erholung', () => {
    for (const lang of LANGS) {
      for (const key of ['finding.hard_too_hard.text', 'finding.volume_jump.text', 'finding.overload.text', 'finding.easy_too_hard.text', 'dash.findingNote'])
        expect(text(lang, `runs.${key}`), `${lang} ${key}`).toContain(RULE[lang])
      expect(text(lang, 'runs.finding.hard_too_hard.text'), lang).not.toContain('—')
      expect(text(lang, 'runs.finding.overload.text'), lang).toContain('−25')
      expect(text(lang, 'runs.dash.findingNote'), lang).toMatch(/30.*30/)
    }
    expect(text('de', 'runs.finding.progress.text')).toContain('Ob das mehr ist als deine normale Schwankung, ist nicht geprüft.')
    const open: Record<string, RegExp> = { en: /has not been checked/, es: /no se ha comprobado/i, fr: /n’a pas été vérifié|n'a pas été vérifié/, nl: /niet getoetst/, sv: /inte prövats/, da: /ikke undersøgt/, nb: /ikke undersøkt/ }
    for (const [lang, re] of Object.entries(open)) expect(text(lang, 'runs.finding.progress.text'), lang).toMatch(re)
    expect(text('de', 'runs.finding.volume_jump.text')).not.toContain('Läufern')
  })
})

test('Vorschlag 13: die Lauftexte zählen Wochen mit drei Läufen, kein «Wochenziel erreicht», kein Lob', () => {
  const praise: Record<string, RegExp> = { de: /Wochenziel|bleibst|gutes Zeichen/, en: /weekly goal|staying on it|good sign/, es: /objetivo semanal|Sigues|buena señal/, fr: /objectif|restes|bon signe/, nl: /weekdoel|blijft|goed teken/, sv: /veckomål|håller|gott tecken/, da: /ugemål|bliver|godt tegn/, nb: /ukemål|holder|godt tegn/ }
  for (const lang of LANGS) {
    for (const key of ['finding.steady.lead', 'finding.steady.accent', 'finding.steady.text'])
      expect(text(lang, `runs.${key}`), `${lang} ${key}`).not.toMatch(praise[lang])
    // Jede Zählung sagt, was gezählt wird: Wochen mit mindestens drei Läufen.
    for (const key of ['finding.steady.text', 'finding.num.weeksHit', 'dash.week.sub', 'dash.week.ringsAlt', 'dash.week.ringConsistency', 'insight.consistency.text'])
      expect(text(lang, `runs.${key}`), `${lang} ${key}`).toMatch(/3\+|drei|dreimal|three|tres|trois|drie|tre |tre gånger|tre gange|tre ganger/)
  }
  // Bei kurzem Bestand sind es weniger als sechs Wochen; unbekannte Wochen zählen nicht (schutz-lauf).
  expect(text('de', 'runs.finding.steady.text')).toBe('Abgeschlossene Wochen mit mindestens drei Läufen: {{hits}} von {{weeks}}. Kein Hinweis ist keine Entwarnung.')
})
