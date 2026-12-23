import { withheldReason } from '@/domain/withheldPlans'
import { z } from 'zod'
import { exerciseByKey } from '@/data/exercises'
import { TRAINING_RULES } from '@/data/trainingRules'
import { INTENTS, type Phase } from '@/domain/trainingTypes'
import { blocksFor, durationOf } from '@/domain/trainingPlan'
import type { EvidenceRule } from '@/domain/trainingTypes'
import { heldRules, INTENT_OF_TEMPLATE, libraryPlanUsable, materializePlan } from '@/domain/library'
import { libraryMatcher, type FileContent, type ImportLibrary } from '@/domain/planLibraryMatch'
import { eligibleRules, specificityFor, type PlanMode } from '@/domain/trainingRules'
import { createOwnBlock, mondayOnOrAfter } from '@/domain/trainingBlock'
import { planPartSchema } from '@/lib/store/schema'
import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Planaustausch als Datei (Trainingsbereich Etappe 8): Export und Import
 * eines Plans als JSON.
 *
 * Zwei Fassungen:
 *  - 1: eigene Übungen und unveränderte Regeleinheiten. Jede ausgelieferte App
 *    liest sie.
 *  - 2: alles, was der Bestand an einer Einheit trägt — Konditionsteile, Zeit-
 *    und Streckenvorgaben, Pausen, Ziel-RPE, Bibliotheksbezug. Ältere Apps
 *    kennen nur die 1 und lehnen die 2 als «kein Plan» ab: nie still falsch.
 * Der Export schreibt 1, wo 1 alles trägt, sonst 2. Jede Erweiterung des
 * Formats bekommt eine neue Fassungsnummer.
 *
 * Eine Datei ist FREMDER INHALT. Evidenz und Prüfstatus stehen nie in ihr:
 *  - Regeleinheit: aus dem Register. In Fassung 2 mit geänderten Sätzen oder
 *    Wiederholungen nur innerhalb der Spannen der Regel, sonst eigene Einheit;
 *  - Bibliothekseinheit (nur Fassung 2): gegen den Plan der Bibliothek dieses
 *    Geräts geprüft (`planLibraryMatch.ts`). Passt sie, gelten dessen Texte,
 *    Quellen und Prüfstand. Passt sie nicht (andere Fassung, geändert), bleibt
 *    ihr Inhalt, gilt aber als ungeprüft — und ist ohne Vorschauschalter nicht
 *    übernehmbar;
 *  - jede andere Einheit wird zur eigenen Einheit, ohne Evidenzangabe.
 * Was nicht passt, wird gezählt und gemeldet, nie still verworfen.
 */
export const PLAN_FILE_FORMAT = 'kydon-plan'
export const PLAN_FILE_VERSION = 1
export const PLAN_FILE_VERSION_FULL = 2
export const PLAN_FILE_MAX_BYTES = 200_000
/** Mehr Einheiten als ein Bibliotheksplan über 16 Wochen mit fünf Einheiten je Woche hat. */
export const PLAN_FILE_MAX_SESSIONS = 120

/** Absichten der Regeln und der Bibliothekspläne; beide haben Übersetzungen und Anzeige. */
const KNOWN_INTENTS: ReadonlySet<string> = new Set([...INTENTS, ...Object.values(INTENT_OF_TEMPLATE)])
const phaseSchema = z.enum(['GPP', 'BUILD', 'SPECIFIC', 'TAPER', 'TRANSITION'])
const fileSession = z.object({
  day: z.number().int().min(1).max(7),
  weekFrom: z.number().int().min(1).max(26).default(1),
  weekTo: z.number().int().min(1).max(26).nullable().default(null),
  intent: z.string().min(1).max(40),
  title: z.string().max(60).default(''),
  note: z.string().max(200).default(''),
  minutes: z.number().int().min(1).max(600).nullable().default(null),
  ruleId: z.string().max(60).nullable().default(null),
  highIntensity: z.boolean().default(false),
  exercises: z
    .array(z.object({ key: z.string().max(60).optional(), name: z.string().min(1).max(60), sets: z.number().int().min(1).max(20), reps: z.number().int().min(1).max(100).nullable().default(null), load: z.string().max(30).default(''), superset: z.enum(['A', 'B', 'C', 'D', 'E', 'F']).optional() }))
    .max(10)
    .default([]),
})
const fileSchema = z.object({
  format: z.literal(PLAN_FILE_FORMAT),
  version: z.literal(PLAN_FILE_VERSION),
  name: z.string().max(60).default(''),
  weeks: z.number().int().min(1).max(26),
  phase: phaseSchema.default('BUILD'),
  /** Reihenfolge statt Wochentage (Schema 44). Fehlt in älteren Dateien. */
  rotation: z.boolean().optional(),
  sessions: z.array(fileSession).max(PLAN_FILE_MAX_SESSIONS),
})

/** Fassung 2: Teile stehen einmal in einer Liste (Vorlagen dürfen 60 000 Zeichen groß sein), Einheiten verweisen darauf. */
const fullSession = z.strictObject({
  day: z.number().int().min(1).max(7),
  weekFrom: z.number().int().min(1).max(26),
  weekTo: z.number().int().min(1).max(26).nullable(),
  kind: z.enum(['rule', 'own', 'library']),
  intent: z.string().min(1).max(40),
  title: z.string().max(60),
  note: z.string().max(200),
  minutes: z.number().int().min(1).max(600).nullable(),
  ruleId: z.string().max(60).nullable(),
  highIntensity: z.boolean(),
  parts: z.array(z.number().int().min(0)).max(12),
})
const fullSchema = z.strictObject({
  format: z.literal(PLAN_FILE_FORMAT),
  version: z.literal(PLAN_FILE_VERSION_FULL),
  name: z.string().max(60),
  weeks: z.number().int().min(1).max(26),
  phase: phaseSchema,
  rotation: z.boolean().optional(),
  library: z.strictObject({ planId: z.string().min(1).max(60), version: z.string().max(20) }).optional(),
  sessions: z.array(fullSession).max(PLAN_FILE_MAX_SESSIONS),
  parts: z.array(planPartSchema).max(12 * PLAN_FILE_MAX_SESSIONS),
})

/** Warum ein Plan nicht als Datei taugt: er sprengt die Grenzen des Formats (Zahl oder Größe der Einheiten). */
export type PlanLoss = 'limits'

/** Vergleich ohne Rücksicht auf die Reihenfolge der Schlüssel. */
const canonical = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))) : x))

const highIntensityOf = (intent: string) => ['VO2MAX', 'REPEATED_SPRINT', 'REPEATED_HIGH_INTENSITY'].includes(intent)

/** Trägt Fassung 1 den Plan ohne jeden Verlust? */
function fitsVersion1(block: StoredTrainingBlock): boolean {
  if (block.libraryPlanId) return false
  return block.sessions
    .filter((x) => !x.removed)
    .every((s) => {
      if (s.kind === 'library') return false
      if (s.kind !== 'rule') return s.blocks.length <= 10 && s.blocks.every((b) => b.type === 'exercise')
      // Der Empfänger baut die Einheit aus dem Register neu: nur unverändert ist das verlustfrei.
      const rule = TRAINING_RULES.find((r) => r.id === s.ruleId)
      if (!rule) return false
      const built = blocksFor(rule)
      return canonical(built) === canonical(s.blocks) && s.plannedDurationMin === durationOf(built) && s.title === '' && s.highIntensity === highIntensityOf(rule.intent)
    })
}

function version1(block: StoredTrainingBlock) {
  return {
    format: PLAN_FILE_FORMAT,
    version: PLAN_FILE_VERSION,
    name: block.name,
    weeks: block.weeks,
    phase: block.phase,
    ...(block.rotation ? { rotation: true } : {}),
    sessions: block.sessions
      .filter((s) => !s.removed)
      .map((s) => ({
        day: s.day,
        weekFrom: s.weekFrom,
        weekTo: s.weekTo,
        intent: s.primaryIntent,
        title: s.title,
        note: s.note,
        minutes: s.kind === 'rule' ? null : s.plannedDurationMin,
        ruleId: s.kind === 'rule' ? s.ruleId : null,
        ...(s.kind !== 'rule' && s.highIntensity ? { highIntensity: true } : {}),
        exercises: s.blocks.flatMap((b) => (s.kind !== 'rule' && b.type === 'exercise' ? [{ ...(b.exerciseKey ? { key: b.exerciseKey } : {}), name: b.name, sets: b.sets, reps: b.reps, load: b.load, ...(b.superset ? { superset: b.superset } : {}) }] : [])),
      })),
  }
}

function version2(block: StoredTrainingBlock) {
  const parts: StoredPlannedSession['blocks'] = []
  const seen = new Map<string, number>()
  const ref = (part: StoredPlannedSession['blocks'][number]) => {
    const key = canonical(part)
    let i = seen.get(key)
    if (i == null) {
      i = parts.push(part) - 1
      seen.set(key, i)
    }
    return i
  }
  const sessions = block.sessions
    .filter((s) => !s.removed)
    .map((s) => ({
      day: s.day,
      weekFrom: s.weekFrom,
      weekTo: s.weekTo,
      // Eine offene Einheit trägt keine Dosis; beim Empfänger ist sie eine eigene (wie in Fassung 1).
      kind: s.kind === 'open' ? ('own' as const) : s.kind,
      intent: s.primaryIntent,
      title: s.title,
      note: s.note,
      minutes: s.plannedDurationMin,
      ruleId: s.ruleId,
      highIntensity: s.highIntensity,
      parts: s.blocks.map(ref),
    }))
  return {
    format: PLAN_FILE_FORMAT,
    version: PLAN_FILE_VERSION_FULL,
    name: block.name,
    weeks: block.weeks,
    phase: block.phase,
    ...(block.rotation ? { rotation: true } : {}),
    ...(block.libraryPlanId ? { library: { planId: block.libraryPlanId, version: block.libraryVersion ?? '' } } : {}),
    sessions,
    parts,
  }
}

export function exportPlan(block: StoredTrainingBlock): string {
  const old = fitsVersion1(block)
  const text = old ? JSON.stringify(version1(block), null, 2) : JSON.stringify(version2(block))
  // Geschrieben wird nur, was der Import auch annimmt.
  if (text.length > PLAN_FILE_MAX_BYTES || !(old ? fileSchema : fullSchema).safeParse(JSON.parse(text)).success) throw new Error('plan_not_representable')
  return text
}

/** Was einem Export entgegensteht; leer = die Datei trägt den Plan ganz. */
export function planFileLosses(block: StoredTrainingBlock): PlanLoss[] {
  try {
    exportPlan(block)
    return []
  } catch {
    return ['limits']
  }
}

export interface ImportReport {
  /** Einheiten, die aus dem Register neu gebaut wurden. */
  fromRules: number
  /** Einheiten, die als eigene Einheit angelegt wurden (darunter Regeln, die es nicht gibt oder nicht zulässig sind). */
  own: number
  /** Einheiten eines Bibliotheksplans (Fassung 2). */
  fromLibrary: number
  /** Regeln der Datei, die das Register nicht kennt oder die in diesem Modus nicht zulässig sind. */
  unknownRules: number
  /** Einheiten, die an einem belegten Tag lagen oder falsche Wochen hatten. */
  skipped: number
}
/** `newer`: neuere Fassung der Datei. `library`: Bibliotheksplan fehlt auf diesem Gerät. `unreviewed`: ohne Vorschauschalter nicht übernehmbar. `withheld`: bis zur Fachprüfung zurückgehalten. */
export type ImportError = 'too_big' | 'not_json' | 'not_a_plan' | 'newer' | 'library' | 'unreviewed' | 'withheld'
export type ImportResult = { ok: true; block: StoredTrainingBlock; report: ImportReport } | { ok: false; error: ImportError }

export interface ImportContext {
  newId: () => string
  now: string
  startDay: string
  disciplineId: string | null
  family: StoredTrainingBlock['family']
  trainingAgeYears: number | null
  /** Lebensalter für Regeln mit Altersgrenze; fehlt = unbekannt. */
  ageYears?: number | null
  mode: PlanMode
  /** Zuweisung des Trainers: Kennung des Blocks und feste Einheitenkennungen (`<kurz>-<Index>`), damit der Fortschritt zuordenbar bleibt. */
  assignmentId?: string
  /** Fassung 2 mit Bibliotheksbezug: der Plan aus der Bibliothek DIESES Geräts (`planFileLibrary` nennt ihn). */
  library?: ImportLibrary | null
}

/** Feste Einheitenkennung einer zugewiesenen Einheit: Kurzform der Zuweisung und Index in der Nutzlast. */
export const assignedSessionId = (assignmentId: string, index: number): string => `${assignmentId.slice(0, 8)}-${index}`

/** Welchen Bibliotheksplan die Datei braucht; `null`, wenn keinen. */
export function planFileLibrary(text: string): string | null {
  if (text.length > PLAN_FILE_MAX_BYTES) return null
  try {
    const parsed = fullSchema.safeParse(JSON.parse(text))
    return parsed.success ? (parsed.data.library?.planId ?? null) : null
  } catch {
    return null
  }
}

const emptyReport = (): ImportReport => ({ fromRules: 0, own: 0, fromLibrary: 0, unknownRules: 0, skipped: 0 })

function newBlock(f: { name: string; weeks: number; phase: string; rotation?: boolean }, ctx: ImportContext, family: StoredTrainingBlock['family']): StoredTrainingBlock {
  const block = createOwnBlock({ id: ctx.newId(), name: f.name || 'Import', family, disciplineId: ctx.disciplineId, phase: f.phase as Phase, weeks: f.weeks, startDay: ctx.startDay, now: ctx.now })
  block.startDay = mondayOnOrAfter(ctx.startDay)
  if (f.rotation) block.rotation = true
  block.assignmentId = ctx.assignmentId ?? null
  return block
}

const outOfRange = (s: { weekFrom: number; weekTo: number | null }, weeks: number) => s.weekFrom > weeks || (s.weekTo != null && (s.weekTo < s.weekFrom || s.weekTo > weeks))

const sessionBase = (ctx: ImportContext, index: number, s: { day: number; weekFrom: number; weekTo: number | null }) => ({
  id: ctx.assignmentId ? assignedSessionId(ctx.assignmentId, index) : ctx.newId(),
  day: s.day,
  weekFrom: s.weekFrom,
  weekTo: s.weekTo,
  coachModified: false,
  coachModificationReason: null,
  removed: false,
})

/** Belegt die Einheit einen Tag, den in denselben Wochen schon eine hat? */
const taken = (sessions: StoredPlannedSession[], session: StoredPlannedSession, weeks: number) =>
  sessions.some((x) => x.day === session.day && x.weekFrom <= (session.weekTo ?? weeks) && session.weekFrom <= (x.weekTo ?? weeks))

/** Die Regel des Registers, wenn die Datei eine nennt und sie für diese Person in diesem Modus gilt. */
function usableRule(ruleId: string | null, phase: string, ctx: ImportContext): EvidenceRule | null {
  const known = ruleId ? TRAINING_RULES.find((r) => r.id === ruleId) : null
  const usable = known && ctx.family && eligibleRules({ family: ctx.family, intent: known.intent, phase: phase as Phase, mode: ctx.mode, trainingAgeYears: ctx.trainingAgeYears, ageYears: ctx.ageYears }, TRAINING_RULES).some((r) => r.id === known.id)
  return usable ? known : null
}

function ruleSession(known: EvidenceRule, base: ReturnType<typeof sessionBase>, ctx: ImportContext, note: string, blocks: StoredPlannedSession['blocks']): StoredPlannedSession {
  return {
    ...base,
    kind: 'rule',
    title: '',
    note,
    ruleId: known.id,
    ruleVersion: known.version,
    primaryIntent: known.intent,
    evidenceStrength: known.evidence.strength,
    evidenceSpecificity: ctx.family ? specificityFor(known, ctx.family, ctx.disciplineId) : null,
    plannedDurationMin: durationOf(blocks as Parameters<typeof durationOf>[0]),
    highIntensity: highIntensityOf(known.intent),
    blocks,
    retestMetric: known.retestMetric,
  }
}

const ownSession = (base: ReturnType<typeof sessionBase>, s: { title: string; note: string; minutes: number | null; highIntensity: boolean }, intent: string, blocks: StoredPlannedSession['blocks']): StoredPlannedSession => ({
  ...base,
  kind: 'own',
  title: s.title,
  note: s.note,
  ruleId: null,
  ruleVersion: null,
  primaryIntent: intent,
  evidenceStrength: null,
  evidenceSpecificity: null,
  plannedDurationMin: s.minutes,
  highIntensity: s.highIntensity,
  blocks,
  retestMetric: '',
})

/** Unveränderte Teile der Regel, oder Sätze und Wiederholungen innerhalb ihrer Spannen (wie `ownAdaptation.ts`). */
function withinRule(parts: StoredPlannedSession['blocks'], rule: EvidenceRule): boolean {
  const built = blocksFor(rule) as StoredPlannedSession['blocks']
  const p = rule.prescription
  const fits = (value: number | null, ref: number | null, range: [number, number] | undefined) => value === ref || (value != null && ref != null && !!range && value >= range[0] && value <= range[1])
  return (
    parts.length === built.length &&
    parts.every((part, i) => {
      const ref = built[i]
      if (part.type === 'interval' && ref.type === 'interval') return canonical({ ...part, repetitions: 0 }) === canonical({ ...ref, repetitions: 0 }) && fits(part.repetitions, ref.repetitions, p.repetitions)
      if (part.type === 'sprint_repeats' && ref.type === 'sprint_repeats') return canonical({ ...part, sets: 0, repetitions: 0 }) === canonical({ ...ref, sets: 0, repetitions: 0 }) && fits(part.sets, ref.sets, p.sets) && fits(part.repetitions, ref.repetitions, p.repetitions)
      // maxRepsPerSet bleibt außen vor: ältere Dateien tragen noch die frühere Grenze je Satz.
      if (part.type === 'strength' && ref.type === 'strength') return canonical({ ...part, sets: 0, reps: 0, maxRepsPerSet: null }) === canonical({ ...ref, sets: 0, reps: 0, maxRepsPerSet: null }) && fits(part.sets, ref.sets, p.sets) && fits(part.reps, ref.reps, p.repsPerSet)
      return canonical(part) === canonical(ref)
    })
  )
}

/** Übungsschlüssel, die der Katalog dieser App nicht kennt, werden zu eigenen Namen. */
const knownKeys = (parts: StoredPlannedSession['blocks']): StoredPlannedSession['blocks'] =>
  parts.map((b) => ((b.type === 'exercise' || b.type === 'strength') && b.exerciseKey && !exerciseByKey(b.exerciseKey) ? { ...b, exerciseKey: null } : b))

export function importPlan(text: string, ctx: ImportContext): ImportResult {
  if (text.length > PLAN_FILE_MAX_BYTES) return { ok: false, error: 'too_big' }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'not_json' }
  }
  const head = raw as { format?: unknown; version?: unknown } | null
  if (head?.format === PLAN_FILE_FORMAT && typeof head.version === 'number') {
    if (head.version > PLAN_FILE_VERSION_FULL) return { ok: false, error: 'newer' }
    if (head.version === PLAN_FILE_VERSION_FULL) return importVersion2(raw, ctx)
  }
  return importVersion1(raw, ctx)
}

function importVersion1(raw: unknown, ctx: ImportContext): ImportResult {
  const parsed = fileSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'not_a_plan' }
  const f = parsed.data
  const block = newBlock(f, ctx, ctx.family)
  const report = emptyReport()
  const sessions: StoredPlannedSession[] = []

  for (const [index, s] of f.sessions.entries()) {
    if (outOfRange(s, f.weeks)) {
      report.skipped++
      continue
    }
    const known = usableRule(s.ruleId, f.phase, ctx)
    if (s.ruleId && !known) report.unknownRules++
    const intent = KNOWN_INTENTS.has(s.intent) ? s.intent : null
    if (!known && !intent) {
      report.skipped++
      continue
    }
    const base = sessionBase(ctx, index, s)
    const session = known
      ? ruleSession(known, base, ctx, s.note, blocksFor(known) as StoredPlannedSession['blocks'])
      : ownSession(base, s, intent as string, s.exercises.map((e) => ({ type: 'exercise' as const, exerciseKey: e.key && exerciseByKey(e.key) ? e.key : null, name: e.name, sets: e.sets, reps: e.reps, load: e.load, ...(e.superset ? { superset: e.superset } : {}) })))
    if (taken(sessions, session, f.weeks)) {
      report.skipped++
      continue
    }
    sessions.push(session)
    if (session.kind === 'rule') report.fromRules++
    else report.own++
  }
  block.sessions = sessions
  block.retestMetrics = [...new Set(sessions.map((x) => x.retestMetric).filter(Boolean))]
  return { ok: true, block, report }
}

function importVersion2(raw: unknown, ctx: ImportContext): ImportResult {
  const parsed = fullSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'not_a_plan' }
  const f = parsed.data
  if (f.sessions.some((s) => s.parts.some((i) => i >= f.parts.length))) return { ok: false, error: 'not_a_plan' }
  // Annehmen, Vorlage verwenden und Datei laden sind neue Starts.
  if (withheldReason(f.library?.planId)) return { ok: false, error: 'withheld' }
  const lib = f.library ? (ctx.library ?? null) : null
  if (f.library && lib?.plan.plan_id !== f.library.planId) return { ok: false, error: 'library' }
  // Zurückgehaltene Regel: auch über Datei, Vorlage oder Zuweisung nicht neu übernehmen.
  if (lib && heldRules(lib.plan, lib.index.methodRules).length > 0) return { ok: false, error: 'unreviewed' }
  const reference = lib ? materializePlan(lib.plan, lib.weeks, lib.index, lib.exercises, { id: 'ref', startDay: ctx.startDay, now: ctx.now, disciplineId: null }) : null
  const sameVersion = lib != null && lib.plan.version === f.library?.version
  const match = sameVersion && reference ? libraryMatcher(reference.sessions, lib) : null
  // Gilt für den ganzen Block: trägt er die Fassung der Bibliothek unverändert?
  let verified = sameVersion
  let libraryContent = false

  const block = newBlock({ ...f, name: f.name || reference?.name || '' }, ctx, reference?.family ?? ctx.family)
  const report = emptyReport()
  const sessions: StoredPlannedSession[] = []

  for (const [index, s] of f.sessions.entries()) {
    if (outOfRange(s, f.weeks) || !KNOWN_INTENTS.has(s.intent)) {
      report.skipped++
      continue
    }
    const content: FileContent = { ...s, blocks: knownKeys(s.parts.map((i) => f.parts[i] as StoredPlannedSession['blocks'][number])) }
    const base = sessionBase(ctx, index, s)
    let session: StoredPlannedSession
    if (s.kind === 'library') {
      libraryContent = true
      const hit = match?.(content) ?? null
      if (!hit) verified = false
      session = hit
        ? { ...hit, ...base }
        : { ...ownSession(base, content, s.intent, content.blocks), kind: 'library', ruleId: s.ruleId, ruleVersion: f.library?.version || null }
    } else if (s.kind === 'rule') {
      const known = usableRule(s.ruleId, f.phase, ctx)
      if (!known) {
        // Regel unbekannt oder hier nicht zulässig: ihre Dosis wandert nicht mit (wie in Fassung 1).
        report.unknownRules++
        session = ownSession(base, content, s.intent, [])
      } else if (withinRule(content.blocks, known)) {
        session = { ...ruleSession(known, base, ctx, s.note, content.blocks), title: s.title, highIntensity: s.highIntensity }
        session.plannedDurationMin = s.minutes
      } else session = ownSession(base, content, s.intent, content.blocks)
    } else session = ownSession(base, content, s.intent, content.blocks)
    if (taken(sessions, session, f.weeks)) {
      report.skipped++
      continue
    }
    sessions.push(session)
    if (session.kind === 'rule') report.fromRules++
    else if (session.kind === 'library') report.fromLibrary++
    else report.own++
  }

  // Ungeprüfte Regeln nur hinter dem Vorschauschalter: ohne ihn nur geprüfter, unveränderter Bibliotheksinhalt.
  if (libraryContent && ctx.mode !== 'preview' && !(lib && verified && libraryPlanUsable(lib.plan, lib.index.methodRules, ctx.mode))) return { ok: false, error: 'unreviewed' }

  block.sessions = sessions
  if (lib && f.library) {
    block.libraryPlanId = lib.plan.plan_id
    block.libraryVersion = verified ? lib.plan.version : `${f.library.version.slice(0, 19)}~`
    block.retestMetrics = reference!.retestMetrics
  } else block.retestMetrics = [...new Set(sessions.map((x) => x.retestMetric).filter(Boolean))]
  return { ok: true, block, report }
}
