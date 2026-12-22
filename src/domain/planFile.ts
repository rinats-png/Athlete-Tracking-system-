import { z } from 'zod'
import { exerciseByKey } from '@/data/exercises'
import { TRAINING_RULES } from '@/data/trainingRules'
import { INTENTS, type Phase } from '@/domain/trainingTypes'
import { blocksFor, durationOf } from '@/domain/trainingPlan'
import { INTENT_OF_TEMPLATE } from '@/domain/library'
import { eligibleRules, specificityFor, type PlanMode } from '@/domain/trainingRules'
import { createOwnBlock, mondayOnOrAfter } from '@/domain/trainingBlock'
import type { StoredPlannedSession, StoredTrainingBlock } from '@/lib/store/localStore'

/**
 * Planaustausch als Datei (Trainingsbereich Etappe 8): Export und Import
 * eines Plans als JSON.
 *
 * Eine Datei ist FREMDER INHALT. Der Import vertraut ihr nur, was der Mensch
 * selbst gesetzt haben kann: Tag, Wochen, Absicht, Name, Notiz, Dauer, eigene
 * Übungen. Evidenz, Dosis und Prüfstatus stehen nie in der Datei als Wahrheit:
 *  - nennt eine Einheit eine Regel des Registers, die in diesem Modus zulässig
 *    ist, wird die Einheit AUS DEM REGISTER neu gebaut (Dosis, Evidenz);
 *  - jede andere Einheit wird zur eigenen Einheit, ohne Evidenzangabe.
 * Was nicht passt, wird gezählt und gemeldet, nie still verworfen.
 *
 * Der Export lehnt ab, was die Datei nicht tragen kann (`planFileLosses`):
 * lieber keine Datei als leere oder verfälschte Einheiten beim Empfänger.
 */
export const PLAN_FILE_FORMAT = 'kydon-plan'
export const PLAN_FILE_VERSION = 1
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

/** Warum ein Plan nicht als Datei taugt. */
export type PlanLoss = 'conditioning' | 'dose' | 'restRpe' | 'parts' | 'limits'

/** Reine Wiederholungszahl, wie die Datei sie trägt (1–100). */
const plainReps = (text: string) => /^\s*\d+\s*$/.test(text) && Number(text) >= 1 && Number(text) <= 100

/** Vergleich ohne Rücksicht auf die Reihenfolge der Schlüssel. */
const canonical = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b))) : x))

/** Was beim Export verloren ginge oder sich ändern würde; leer = die Datei trägt den Plan. */
export function planFileLosses(block: Pick<StoredTrainingBlock, 'sessions'>): PlanLoss[] {
  const out = new Set<PlanLoss>()
  for (const s of block.sessions.filter((x) => !x.removed)) {
    if (s.kind === 'rule') {
      // Der Empfänger baut die Einheit aus dem Register neu: nur unverändert ist das verlustfrei.
      const rule = TRAINING_RULES.find((r) => r.id === s.ruleId)
      if (!rule || canonical(blocksFor(rule)) !== canonical(s.blocks)) out.add('parts')
      continue
    }
    let count = 0
    for (const b of s.blocks) {
      if (b.type === 'library_conditioning') out.add('conditioning')
      else if (b.type === 'exercise') count++
      else if (b.type === 'library_exercise') {
        count++
        if (b.reps != null && !plainReps(b.reps)) out.add('dose')
        if (b.restS != null || b.rpe != null || b.note) out.add('restRpe')
        if (b.sets == null || b.name.length > 60 || (b.intensity ?? '').length > 30) out.add('limits')
      } else out.add('parts')
    }
    if (count > 10) out.add('limits')
  }
  return [...out]
}

export function exportPlan(block: StoredTrainingBlock): string {
  if (planFileLosses(block).length > 0) throw new Error('plan_not_representable')
  const file = {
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
        // «reduced» ist bei Bibliotheksplänen ein Kennzeichen der Entlastungswoche, kein Text für den Empfänger.
        note: s.kind === 'library' && s.note === 'reduced' ? '' : s.note,
        minutes: s.kind === 'rule' ? null : s.plannedDurationMin,
        ruleId: s.kind === 'rule' ? s.ruleId : null,
        ...(s.kind !== 'rule' && s.highIntensity ? { highIntensity: true } : {}),
        // Übungen aus der Bibliothek gehen als gewöhnliche Übungen mit: Name, Sätze, Wiederholungen, Intensität.
        // Regel, Evidenz und Prüfstatus bleiben beim Absender — beim Empfänger ist es eine eigene Einheit.
        exercises: s.blocks.flatMap((b) => {
          if (b.type === 'exercise') return [{ ...(b.exerciseKey ? { key: b.exerciseKey } : {}), name: b.name, sets: b.sets, reps: b.reps, load: b.load, ...(b.superset ? { superset: b.superset } : {}) }]
          if (b.type === 'library_exercise') return [{ name: b.name, sets: b.sets as number, reps: b.reps == null ? null : Number(b.reps), load: b.intensity ?? '', ...(b.superset ? { superset: b.superset } : {}) }]
          return []
        }),
      })),
  }
  return JSON.stringify(file, null, 2)
}

export interface ImportReport {
  /** Einheiten, die aus dem Register neu gebaut wurden. */
  fromRules: number
  /** Einheiten, die als eigene Einheit angelegt wurden (darunter Regeln, die es nicht gibt oder nicht zulässig sind). */
  own: number
  /** Regeln der Datei, die das Register nicht kennt oder die in diesem Modus nicht zulässig sind. */
  unknownRules: number
  /** Einheiten, die an einem belegten Tag lagen oder falsche Wochen hatten. */
  skipped: number
}
export type ImportError = 'too_big' | 'not_json' | 'not_a_plan'
export type ImportResult = { ok: true; block: StoredTrainingBlock; report: ImportReport } | { ok: false; error: ImportError }

export interface ImportContext {
  newId: () => string
  now: string
  startDay: string
  disciplineId: string | null
  family: StoredTrainingBlock['family']
  trainingAgeYears: number | null
  mode: PlanMode
  /** Zuweisung des Trainers: Kennung des Blocks und feste Einheitenkennungen (`<kurz>-<Index>`), damit der Fortschritt zuordenbar bleibt. */
  assignmentId?: string
}

/** Feste Einheitenkennung einer zugewiesenen Einheit: Kurzform der Zuweisung und Index in der Nutzlast. */
export const assignedSessionId = (assignmentId: string, index: number): string => `${assignmentId.slice(0, 8)}-${index}`

export function importPlan(text: string, ctx: ImportContext): ImportResult {
  if (text.length > PLAN_FILE_MAX_BYTES) return { ok: false, error: 'too_big' }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'not_json' }
  }
  const parsed = fileSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: 'not_a_plan' }
  const f = parsed.data
  const block = createOwnBlock({ id: ctx.newId(), name: f.name || 'Import', family: ctx.family, disciplineId: ctx.disciplineId, phase: f.phase as Phase, weeks: f.weeks, startDay: ctx.startDay, now: ctx.now })
  block.startDay = mondayOnOrAfter(ctx.startDay)
  if (f.rotation) block.rotation = true
  block.assignmentId = ctx.assignmentId ?? null
  const report: ImportReport = { fromRules: 0, own: 0, unknownRules: 0, skipped: 0 }
  const sessions: StoredPlannedSession[] = []
  const overlaps = (a: StoredPlannedSession, b: StoredPlannedSession) => a.weekFrom <= (b.weekTo ?? f.weeks) && b.weekFrom <= (a.weekTo ?? f.weeks)

  for (const [index, s] of f.sessions.entries()) {
    const weekTo = s.weekTo
    if (s.weekFrom > f.weeks || (weekTo != null && (weekTo < s.weekFrom || weekTo > f.weeks))) {
      report.skipped++
      continue
    }
    const known = s.ruleId ? TRAINING_RULES.find((r) => r.id === s.ruleId) : null
    const usable = known && ctx.family && eligibleRules({ family: ctx.family, intent: known.intent, phase: f.phase, mode: ctx.mode, trainingAgeYears: ctx.trainingAgeYears }, TRAINING_RULES).some((r) => r.id === known.id)
    if (s.ruleId && !usable) report.unknownRules++
    const intent = KNOWN_INTENTS.has(s.intent) ? s.intent : null
    if (!usable && !intent) {
      report.skipped++
      continue
    }
    const base = { id: ctx.assignmentId ? assignedSessionId(ctx.assignmentId, index) : ctx.newId(), day: s.day, weekFrom: s.weekFrom, weekTo, coachModified: false, coachModificationReason: null, removed: false }
    let session: StoredPlannedSession
    if (usable && known) {
      const blocks = blocksFor(known)
      session = {
        ...base,
        kind: 'rule',
        title: '',
        note: s.note,
        ruleId: known.id,
        ruleVersion: known.version,
        primaryIntent: known.intent,
        evidenceStrength: known.evidence.strength,
        evidenceSpecificity: ctx.family ? specificityFor(known, ctx.family, ctx.disciplineId) : null,
        plannedDurationMin: durationOf(blocks),
        highIntensity: ['VO2MAX', 'REPEATED_SPRINT', 'REPEATED_HIGH_INTENSITY'].includes(known.intent),
        blocks: blocks as StoredPlannedSession['blocks'],
        retestMetric: known.retestMetric,
      }
    } else {
      session = {
        ...base,
        kind: 'own',
        title: s.title,
        note: s.note,
        ruleId: null,
        ruleVersion: null,
        primaryIntent: intent as string,
        evidenceStrength: null,
        evidenceSpecificity: null,
        plannedDurationMin: s.minutes,
        highIntensity: s.highIntensity,
        blocks: s.exercises.map((e) => ({ type: 'exercise' as const, exerciseKey: e.key && exerciseByKey(e.key) ? e.key : null, name: e.name, sets: e.sets, reps: e.reps, load: e.load, ...(e.superset ? { superset: e.superset } : {}) })),
        retestMetric: '',
      }
    }
    if (sessions.some((x) => x.day === session.day && overlaps(x, session))) {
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
