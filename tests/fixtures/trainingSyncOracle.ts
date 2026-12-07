import { createHash } from 'node:crypto'
import { z } from 'zod'
import { scoreFor } from '../../src/domain/workoutBenchmarks'
import {
  canonicalSyncJson, decodeTrainingSyncPayload, trainingSyncBatch, trainingSyncClient, trainingSyncKey,
  TRAINING_SYNC_MAX_BATCH_BYTES, type TrainingSyncBatch, type TrainingSyncEntity, type TrainingSyncKey,
  type TrainingSyncRow, type TrainingSyncScope,
} from '../../src/lib/supabase/trainingSyncContract'

type AuthenticatedActor = { userId: string; role: 'athlete' | 'coach' | 'admin' }
type LegacyReference = { kind: 'diary-session' | 'workout' | 'test-result' | 'plan-block'; id: string }
type Failure = { status: 'invalid' | 'unsupported' | 'denied' | 'epoch-changed' | 'resnapshot' |
  'operation-reused' | 'conflict' | 'tombstoned' | 'immutable' | 'invalid-relation' }
type Applied = { status: 'applied'; revision: number }
type ScopeState = {
  athleteUserId: string | null
  epoch: string
  revision: number
  floor: number
  rows: Map<string, TrainingSyncRow>
  receipts: Map<string, { request: string; response: Applied }>
  legacyReferences: Set<string>
}

const scopeKey = ({ poolId, athleteId }: TrainingSyncScope) => `${poolId}:${athleteId}`
const rowKey = ({ kind, id }: TrainingSyncKey | LegacyReference) => `${kind}:${id}`

function hasKind<Kind extends TrainingSyncEntity['kind']>(row: TrainingSyncRow | undefined, kind: Kind): row is Extract<TrainingSyncEntity, { kind: Kind }> & { revision: number } {
  return row?.kind === kind && row.payload != null
}

function live<Kind extends TrainingSyncEntity['kind']>(rows: Map<string, TrainingSyncRow>, kind: Kind, id: string) {
  const row = rows.get(rowKey({ kind, id }))
  return hasKind(row, kind) ? row : undefined
}

function validGraph(rows: Map<string, TrainingSyncRow>, legacy: Set<string>): boolean {
  const seen = new Set<string>()
  const unique = (...parts: (string | number)[]) => {
    const key = JSON.stringify(parts)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }
  const versions = new Map<string, number>()
  const protocolCounts = new Map<string, number>()
  const totals = new Map<string, number>()
  const sequence = (kind: string, parent: string, ordinal: number, counts: Map<string, number>) => {
    const index = `${kind}:${parent}`
    counts.set(parent, Math.max(ordinal, counts.get(parent) ?? 0))
    totals.set(index, (totals.get(index) ?? 0) + 1)
    return unique(kind, parent, ordinal)
  }

  for (const row of rows.values()) {
    if (row.payload == null) continue
    const { kind, payload, id } = row
    switch (kind) {
      case 'routine-version':
        if (!live(rows, 'routine', payload.routineId) || !sequence(kind, payload.routineId, payload.ordinal, versions)) return false
        break
      case 'block-result':
        if (!legacy.has(rowKey({ kind: 'diary-session', id: payload.diarySessionId }))) return false
        if (!unique(kind, payload.diarySessionId)) return false
        if (payload.template) {
          const { routineId, routineVersionId } = payload.template
          const version = live(rows, 'routine-version', routineVersionId)
          if (version?.payload.routineId !== routineId) return false
          const seenIndices = new Set<number>()
          for (const { blockIndex } of payload.timedBlocks) {
            if (blockIndex == null) continue
            const block = version.payload.blocks[blockIndex]
            if (!block || block.kind === 'strength' || seenIndices.has(blockIndex)) return false
            seenIndices.add(blockIndex)
          }
          for (const { blockIndex } of payload.strengthBlocks ?? []) {
            if (version.payload.blocks[blockIndex]?.kind !== 'strength' || seenIndices.has(blockIndex)) return false
            seenIndices.add(blockIndex)
          }
        }
        break
      case 'benchmark-protocol':
        if (!live(rows, 'benchmark', payload.benchmarkId) || !sequence(kind, payload.benchmarkId, payload.ordinal, protocolCounts)) return false
        if (payload.routineVersionId && (payload.routineSnapshot || !live(rows, 'routine-version', payload.routineVersionId))) return false
        break
      case 'benchmark-attempt': {
        const protocol = live(rows, 'benchmark-protocol', payload.protocolId)
        if (protocol?.payload.benchmarkId !== payload.benchmarkId) return false
        const { ordinal: version, procedure, equipment, conditions, score, capSeconds, routineSnapshot: routine } = protocol.payload
        if (payload.status === 'complete' && !scoreFor({ version, procedure, equipment, conditions, score, capSeconds, routine }, payload)) return false
        if (payload.workoutId && (payload.routineResultId || !legacy.has(rowKey({ kind: 'workout', id: payload.workoutId })) ||
          !unique(kind, payload.benchmarkId, 'workout', payload.workoutId))) return false
        if (payload.routineResultId && (!live(rows, 'block-result', payload.routineResultId) ||
          !unique(kind, payload.benchmarkId, 'block-result', payload.routineResultId))) return false
        break
      }
      case 'competition-baseline':
        if (!live(rows, 'competition-profile', payload.profileId)) return false
        if (payload.resultId && (!legacy.has(rowKey({ kind: 'test-result', id: payload.resultId })) || !unique(kind, payload.resultId))) return false
        break
      case 'competition-split': {
        const baseline = live(rows, 'competition-baseline', payload.baselineId)
        if (!baseline || !unique(kind, payload.baselineId, payload.segment)) return false
        if (baseline.payload.resultId != null && payload.source !== 'training') return false
        break
      }
      case 'pathway':
        if (!live(rows, 'competition-profile', payload.profileId)) return false
        if (payload.basisId && live(rows, 'competition-baseline', payload.basisId)?.payload.profileId !== payload.profileId) return false
        if (payload.linkedBlockId && !legacy.has(rowKey({ kind: 'plan-block', id: payload.linkedBlockId }))) return false
        break
      case 'training-context':
      case 'competition-profile':
        if (!unique(kind)) return false
        break
      default:
        // Routinenkopf und Benchmarkexistenz werden nach dem Aufbau der Versionszählung geprüft.
        if (!unique(kind, id)) return false
    }
  }
  for (const row of rows.values()) {
    if (row.payload == null) continue
    if (row.kind === 'routine') {
      const head = live(rows, 'routine-version', row.payload.headVersionId)
      if (!head || head.payload.routineId !== row.id || head.payload.title !== row.payload.title ||
        head.payload.ordinal !== versions.get(row.id) || head.payload.ordinal !== totals.get(`routine-version:${row.id}`)) return false
    }
    if (row.kind === 'benchmark' && (!protocolCounts.has(row.id) ||
      protocolCounts.get(row.id) !== totals.get(`benchmark-protocol:${row.id}`))) return false
  }
  return true
}

function keepsIdentity(before: TrainingSyncRow | undefined, after: TrainingSyncEntity): boolean {
  if (before?.payload == null) return true
  switch (after.kind) {
    case 'block-result':
      return before.kind === after.kind && before.payload.diarySessionId === after.payload.diarySessionId &&
        canonicalSyncJson(before.payload.template) === canonicalSyncJson(after.payload.template)
    case 'benchmark-attempt':
      return before.kind === after.kind && before.payload.benchmarkId === after.payload.benchmarkId &&
        before.payload.protocolId === after.payload.protocolId && before.payload.createdAt === after.payload.createdAt
    case 'competition-baseline':
    case 'pathway':
      return before.kind === after.kind && before.payload.profileId === after.payload.profileId
    case 'competition-split':
      return before.kind === after.kind && before.payload.baselineId === after.payload.baselineId &&
        before.payload.segment === after.payload.segment
    default:
      return true
  }
}

/** Deterministisches Vertragsmodell, ausschließlich für synthetische Fixtures. */
export class TrainingSyncOracle {
  private scopes = new Map<string, ScopeState>()

  provision(scope: TrainingSyncScope, athleteUserId: string, epoch: string, references: LegacyReference[] = []) {
    const previous = this.scopes.get(scopeKey(scope))
    if (previous?.epoch === epoch) throw new Error('Kontoepoche muss wechseln')
    this.scopes.set(scopeKey(scope), {
      athleteUserId, epoch, revision: 0, floor: 0, rows: new Map(), receipts: new Map(),
      legacyReferences: new Set(references.map(rowKey)),
    })
  }

  private authorized(actor: AuthenticatedActor, scope: TrainingSyncScope): ScopeState | undefined {
    const state = this.scopes.get(scopeKey(scope))
    if (actor.role === 'athlete' && state?.athleteUserId === actor.userId) return state
  }

  read(actor: AuthenticatedActor, request: unknown): Failure | {
    status: 'snapshot' | 'delta'; accountEpoch: string; revision: number; rows: TrainingSyncRow[]
  } {
    const parsed = trainingSyncClient.safeExtend({
      ...trainingSyncKey.shape, accountEpoch: z.string().nullable(), after: z.int().nonnegative().nullable(),
    }).safeParse(request)
    if (!parsed.success) return { status: 'unsupported' }
    const input = parsed.data
    const state = this.authorized(actor, input)
    if (!state) return { status: 'denied' }
    if (input.accountEpoch != null && input.accountEpoch !== state.epoch) return { status: 'epoch-changed' }
    if (input.after != null && (input.accountEpoch == null || input.after < state.floor || input.after > state.revision)) return { status: 'resnapshot' }
    const rows = [...state.rows.values()]
      .filter((row) => input.after == null ? row.payload != null : row.revision > input.after)
      .sort((a, b) => a.revision - b.revision || rowKey(a).localeCompare(rowKey(b)))
    return {
      status: input.after == null ? 'snapshot' : 'delta', accountEpoch: state.epoch,
      revision: state.revision, rows: structuredClone(rows),
    }
  }

  write(actor: AuthenticatedActor, request: unknown): Applied | Failure {
    if (!trainingSyncClient.safeParse({
      protocolVersion: (request as Partial<TrainingSyncBatch> | null)?.protocolVersion,
      clientSchemaVersion: (request as Partial<TrainingSyncBatch> | null)?.clientSchemaVersion,
    }).success) return { status: 'unsupported' }
    const parsed = trainingSyncBatch.safeParse(request)
    if (!parsed.success) return { status: 'invalid' }
    const input = parsed.data
    const state = this.authorized(actor, input)
    if (!state) return { status: 'denied' }
    if (state.epoch !== input.accountEpoch) return { status: 'epoch-changed' }
    if (input.basisRevision < state.floor || input.basisRevision > state.revision) return { status: 'resnapshot' }
    const body = canonicalSyncJson(input)
    if (new TextEncoder().encode(body).length > TRAINING_SYNC_MAX_BATCH_BYTES) return { status: 'invalid' }
    const digest = createHash('sha256').update(body).digest('hex')
    const receipt = state.receipts.get(input.operationId)
    if (receipt) return receipt.request === digest ? { ...receipt.response } : { status: 'operation-reused' }

    const next = new Map(state.rows)
    const revision = state.revision + 1
    const seen = new Set<string>()
    for (const mutation of input.mutations) {
      const key = rowKey(mutation)
      if (seen.has(key)) return { status: 'invalid' }
      seen.add(key)
      const current = next.get(key)
      if (current?.payload === null) return { status: 'tombstoned' }
      if (mutation.expectedRevision !== (current?.revision ?? null)) return { status: 'conflict' }
      if (mutation.expectedRevision != null && mutation.expectedRevision > input.basisRevision) return { status: 'conflict' }
      const { kind, id } = mutation
      if (mutation.payload === null) {
        if (!current) return { status: 'conflict' }
        next.set(key, { kind, id, revision, payload: null })
        continue
      }
      if ((kind === 'routine-version' || kind === 'benchmark-protocol') && current) return { status: 'immutable' }
      const payload = decodeTrainingSyncPayload(kind, mutation.payload)
      if (!payload) return { status: 'invalid' }
      // Der Decoder bindet den Inhalt an genau die angegebene Entitätsart.
      const entity = { kind, id, payload } as TrainingSyncEntity
      if (!keepsIdentity(current, entity)) return { status: 'immutable' }
      next.set(key, { ...entity, revision })
    }
    if (!validGraph(next, state.legacyReferences)) return { status: 'invalid-relation' }

    const response: Applied = { status: 'applied', revision }
    state.rows = next
    state.revision = revision
    state.receipts.set(input.operationId, { request: digest, response })
    return { ...response }
  }

  /** Zulässige Test-Operation anstelle eines eigenen Endpunkts. */
  erase(actor: AuthenticatedActor, scope: TrainingSyncScope, expectedEpoch: string, nextEpoch: string): { status: 'erased' } | Failure {
    const state = this.authorized(actor, scope)
    if (!state) return { status: 'denied' }
    if (state.epoch !== expectedEpoch) return { status: 'epoch-changed' }
    if (expectedEpoch === nextEpoch) return { status: 'invalid' }
    this.scopes.set(scopeKey(scope), {
      athleteUserId: null, epoch: nextEpoch, revision: 0, floor: 0, rows: new Map(),
      receipts: new Map(), legacyReferences: new Set(),
    })
    return { status: 'erased' }
  }

  /** Auslösung einer bereits entschiedenen Fristbereinigung, ohne Geräteuhr. */
  compact(scope: TrainingSyncScope) {
    const state = this.scopes.get(scopeKey(scope))
    if (!state) return
    state.floor = ++state.revision
    state.receipts.clear()
    for (const [key, row] of state.rows) if (row.payload == null) state.rows.delete(key)
  }

  activeExport(actor: AuthenticatedActor, scope: TrainingSyncScope) {
    const state = this.authorized(actor, scope)
    if (!state) return { status: 'denied' }
    return {
      status: 'exported', protocolVersion: 1, revision: state.revision,
      entries: structuredClone([...state.rows.values()].filter((row) => row.payload != null)),
    }
  }
}
