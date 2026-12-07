import { expect, test } from '@playwright/test'
import {
  type TrainingSyncBatch, type TrainingSyncEntity, type TrainingSyncRow,
} from '../src/lib/supabase/trainingSyncContract'
import { ATHLETE_DOCUMENT_SCHEMA_VERSION, stripSeries } from '../src/lib/supabase/series'
import { emptyData } from '../src/lib/store/schema'
import { TrainingSyncOracle } from './fixtures/trainingSyncOracle'

const scope = { poolId: 'pool-a', athleteId: 'athlete-a' }
const foreign = { poolId: 'pool-b', athleteId: 'athlete-b' }
const alice = { userId: 'user-a', role: 'athlete' } as const
const bob = { userId: 'user-b', role: 'athlete' } as const
const coach = { userId: 'coach-a', role: 'coach' } as const
const admin = { userId: 'admin-a', role: 'admin' } as const
const client = { protocolVersion: 1, clientSchemaVersion: 50 } as const
const context = { days: [1, 3], fixedDays: [2], minutes: 45, testGear: null, trainingGear: [] }
const at = '2026-10-19T13:42:00.000Z'
const day = '2026-10-19'
const plan = [{ kind: 'run', name: 'Lauf', targetM: 5000, targetMin: null }] as const
const routineHead = { kind: 'routine', id: 'my-routine', expectedRevision: null, payload: { title: 'Runde', headVersionId: 'v1', archived: false } } as const
const routineVersion = { kind: 'routine-version' as const, id: 'v1', expectedRevision: null, payload: { routineId: 'my-routine', ordinal: 1, title: 'Runde', createdAt: at, blocks: [...plan] } }

function fixture() {
  const oracle = new TrainingSyncOracle()
  oracle.provision(scope, alice.userId, 'epoch-a', [{ kind: 'diary-session', id: 'diary-a' }])
  oracle.provision(foreign, bob.userId, 'epoch-b', [{ kind: 'diary-session', id: 'diary-b' }])
  return oracle
}

function batch(operationId: string, basisRevision: number, mutations: TrainingSyncBatch['mutations']): TrainingSyncBatch {
  return { ...scope, ...client, accountEpoch: 'epoch-a', operationId, basisRevision, mutations }
}

function contextChange(minutes: number, expectedRevision: number | null): TrainingSyncBatch['mutations'][number] {
  return { kind: 'training-context', id: 'context', expectedRevision, payload: { ...context, minutes } }
}

/** Separate Cache-Inhalte und bestätigte Lesemarken. Eine lokale Schreibwarteschlange behält ihre Ausgangsbasis. */
class FixtureDevice {
  rows = new Map<string, TrainingSyncRow>()
  revision: number | null = null
  epoch: string | null = null

  refresh(oracle: TrainingSyncOracle, interrupted = false) {
    const reply = oracle.read(alice, { ...scope, ...client, accountEpoch: this.epoch, after: this.revision })
    if ('rows' in reply && !interrupted) {
      const next = reply.status === 'snapshot' ? new Map<string, TrainingSyncRow>() : new Map(this.rows)
      for (const row of reply.rows) {
        const key = `${row.kind}:${row.id}`
        if (row.payload == null) next.delete(key)
        else next.set(key, row)
      }
      this.rows = next
      this.revision = reply.revision
      this.epoch = reply.accountEpoch
    }
    return reply.status
  }
}

test('zwei Geräte konvergieren und behalten ihre Lesemarke nach unterbrochenem Speichern', () => {
  const oracle = fixture()
  const a = new FixtureDevice()
  const b = new FixtureDevice()
  expect(a.refresh(oracle)).toBe('snapshot')
  expect(b.refresh(oracle)).toBe('snapshot')
  expect(oracle.write(alice, batch('a-1', 0, [contextChange(45, null)]))).toEqual({ status: 'applied', revision: 1 })
  expect(oracle.write(alice, batch('b-1', 0, [routineHead, routineVersion]))).toEqual({ status: 'applied', revision: 2 })
  expect(a.refresh(oracle, true)).toBe('delta')
  expect(a.revision).toBe(0)
  expect(a.rows.size).toBe(0)
  expect(a.refresh(oracle)).toBe('delta')
  expect(b.refresh(oracle)).toBe('delta')
  expect(a.revision).toBe(2)
  expect(a.rows).toEqual(b.rows)
  expect(b.rows.size).toBe(3)
})

test('gleichzeitige Änderung desselben Kontexts braucht aktuelle Revision und bewusste Konfliktauflösung', () => {
  const oracle = fixture()
  expect(oracle.write(alice, batch('initial', 0, [contextChange(45, null)]))).toMatchObject({ status: 'applied' })
  const a = batch('a-edit', 1, [contextChange(60, 1)])
  const b = batch('b-edit', 1, [contextChange(30, 1)])
  expect(oracle.write(alice, a)).toEqual({ status: 'applied', revision: 2 })
  expect(oracle.write(alice, b)).toEqual({ status: 'conflict' })
  expect(oracle.write(alice, batch('b-confirmed', 2, [contextChange(30, 2)]))).toEqual({ status: 'applied', revision: 3 })
})

test('Replay einer bestätigten Operation behält die Revision und bindet sich an den Inhalt', () => {
  const oracle = fixture()
  const initial = batch('send-again', 0, [contextChange(45, null)])
  const response = oracle.write(alice, initial)
  expect(response).toEqual({ status: 'applied', revision: 1 })
  const retry = batch('send-again', 0, [{
    kind: 'training-context', id: 'context', expectedRevision: null,
    payload: { trainingGear: [], testGear: null, minutes: 45, fixedDays: [2], days: [1, 3] },
  }])
  expect(oracle.write(alice, retry)).toEqual(response)
  expect(oracle.write(alice, batch('send-again', 0, [contextChange(30, null)]))).toEqual({ status: 'operation-reused' })
  expect(oracle.read(alice, { ...scope, ...client, accountEpoch: 'epoch-a', after: 1 })).toMatchObject({ revision: 1, rows: [] })
})

test('Löschung überholt verzögerte Änderungen und gibt keine alte Nutzlast preis', () => {
  const oracle = fixture()
  const a = new FixtureDevice()
  const b = new FixtureDevice()
  const delayed = batch('stale-update', 1, [contextChange(25, 1)])
  oracle.write(alice, batch('initial', 0, [contextChange(45, null)]))
  a.refresh(oracle)
  b.refresh(oracle)
  const deletion = batch('delete', 1, [{ kind: 'training-context', id: 'context', expectedRevision: 1, payload: null }])
  expect(oracle.write(alice, deletion)).toEqual({ status: 'applied', revision: 2 })
  expect(oracle.write(alice, delayed)).toEqual({ status: 'tombstoned' })
  expect(oracle.read(alice, { ...scope, ...client, accountEpoch: 'epoch-a', after: 0 })).toMatchObject({
    rows: [{ kind: 'training-context', id: 'context', revision: 2, payload: null }],
  })
  expect(a.refresh(oracle)).toBe('delta')
  expect(b.refresh(oracle)).toBe('delta')
  expect(a.rows.size).toBe(0)
  expect(a.rows).toEqual(b.rows)
  expect(oracle.activeExport(alice, scope)).toMatchObject({ entries: [] })
  oracle.compact(scope)
  expect(b.refresh(oracle)).toBe('resnapshot')
  expect(oracle.write(alice, delayed)).toEqual({ status: 'resnapshot' })
  expect(oracle.read(alice, { ...scope, ...client, accountEpoch: null, after: null })).toMatchObject({ rows: [], revision: 3 })
})

test('Berechtigung und Kontoepoche isolieren Lesen, Schreiben, Export und Erasure', () => {
  const oracle = fixture()
  oracle.write(alice, batch('initial', 0, [contextChange(45, null)]))
  for (const wrongActor of [bob, coach, admin]) {
    expect(oracle.read(wrongActor, { ...scope, ...client, accountEpoch: 'epoch-a', after: 0 })).toEqual({ status: 'denied' })
    expect(oracle.write(wrongActor, batch('change', 1, [contextChange(60, 1)]))).toEqual({ status: 'denied' })
    expect(oracle.activeExport(wrongActor, scope)).toEqual({ status: 'denied' })
    expect(oracle.erase(wrongActor, scope, 'epoch-a', 'rotated')).toEqual({ status: 'denied' })
  }
  expect(oracle.erase(alice, scope, 'epoch-a', 'rotated')).toEqual({ status: 'erased' })
  expect(oracle.activeExport(alice, scope)).toEqual({ status: 'denied' })
  oracle.provision(scope, alice.userId, 'new-account')
  expect(oracle.write(alice, batch('initial', 0, [contextChange(45, null)]))).toEqual({ status: 'epoch-changed' })
  expect(oracle.read(alice, { ...scope, ...client, accountEpoch: 'epoch-a', after: 0 })).toEqual({ status: 'epoch-changed' })
  expect(oracle.activeExport(alice, scope)).toMatchObject({ entries: [] })
  expect(oracle.read(bob, { ...foreign, ...client, accountEpoch: 'epoch-b', after: 0 })).toMatchObject({ revision: 0 })
})

test('v48 bleibt eigener Dokumentvertrag und erhält keine neuen Felder oder Endpunktzugriffe', () => {
  const oracle = fixture()
  expect(ATHLETE_DOCUMENT_SCHEMA_VERSION).toBe(48)
  const athlete = stripSeries(emptyData().athletes[0])
  for (const key of ['trainingContext', 'benchmarks', 'competitionLab', 'routines', 'routineHistory', 'routineVersions']) {
    expect(athlete).not.toHaveProperty(key)
  }
  const v48 = { ...client, clientSchemaVersion: 48 }
  expect(oracle.read(alice, { ...scope, ...v48, accountEpoch: null, after: null })).toEqual({ status: 'unsupported' })
  expect(oracle.write(alice, { ...batch('old', 0, [contextChange(45, null)]), ...v48 })).toEqual({ status: 'unsupported' })
  expect(oracle.read(alice, { ...scope, ...client, protocolVersion: 2, accountEpoch: null, after: null })).toEqual({ status: 'unsupported' })
  expect(oracle.read(alice, { ...scope, ...client, clientSchemaVersion: 49, accountEpoch: null, after: null })).toMatchObject({ status: 'snapshot' })
  expect(oracle.activeExport(alice, scope)).toMatchObject({ entries: [] })
})

test('Routinenkopf, Version und Abschluss sind atomar, referenzgebunden und exportierbar', () => {
  const oracle = fixture()
  const result: TrainingSyncEntity = {
    kind: 'block-result', id: 'result-a', payload: {
      day, title: 'Runde', durationMin: 30, rpe: 4, diarySessionId: 'diary-a',
      template: { routineId: 'my-routine', routineVersionId: 'v1' },
      timedBlocks: [{ blockIndex: 0, title: 'Lauf', seconds: 1800, distanceM: 5000 }],
    },
  }
  const resultWrite = { ...result, expectedRevision: null }
  expect(oracle.write(alice, batch('only-result', 0, [resultWrite]))).toEqual({ status: 'invalid-relation' })
  expect(oracle.write(alice, batch('wrong-parent', 0, [routineHead, routineVersion,
    { ...resultWrite, payload: { ...result.payload, diarySessionId: 'diary-b' } },
  ]))).toEqual({ status: 'invalid-relation' })
  expect(oracle.activeExport(alice, scope)).toMatchObject({ revision: 0, entries: [] })
  expect(oracle.write(alice, batch('whole-routine', 0, [routineHead, routineVersion, resultWrite]))).toEqual({ status: 'applied', revision: 1 })
  expect(oracle.write(alice, batch('other-result', 1, [{ ...resultWrite, id: 'duplicate-result' }]))).toEqual({ status: 'invalid-relation' })
  expect(oracle.write(alice, batch('duplicate-block', 1, [{ ...resultWrite, expectedRevision: 1,
    payload: { ...result.payload, timedBlocks: [...result.payload.timedBlocks, ...result.payload.timedBlocks] },
  }]))).toEqual({ status: 'invalid-relation' })
  expect(oracle.write(alice, batch('invalid-kind', 1, [{ ...resultWrite, expectedRevision: 1,
    payload: { ...result.payload, strengthBlocks: [{ blockIndex: 0, completedSets: 5 }] },
  }]))).toEqual({ status: 'invalid-relation' })
  expect(oracle.write(alice, batch('rpe-correction', 1, [{ ...resultWrite, expectedRevision: 1,
    payload: { ...result.payload, rpe: 5 },
  }]))).toEqual({ status: 'applied', revision: 2 })
  expect(oracle.write(alice, batch('edit-v1', 2, [{ ...routineVersion, expectedRevision: 1 }]))).toEqual({ status: 'immutable' })
  const version2 = { ...routineVersion, id: 'v2', payload: { ...routineVersion.payload, ordinal: 2, title: 'Runde neu' } }
  const head2 = { ...routineHead, expectedRevision: 1, payload: { ...routineHead.payload, title: 'Runde neu', headVersionId: 'v2' } }
  expect(oracle.write(alice, batch('new-version', 2, [head2, version2]))).toEqual({ status: 'applied', revision: 3 })
  expect(oracle.write(alice, batch('delete-used-version', 3, [{ ...routineVersion, expectedRevision: 1, payload: null }]))).toEqual({ status: 'invalid-relation' })
  expect(oracle.activeExport(alice, scope)).toMatchObject({ entries: expect.arrayContaining([expect.objectContaining({ ...result, payload: { ...result.payload, rpe: 5 } })]) })
})

test('Benchmarkversuche benötigen die passende Protokollversion und ihre Wertung bleibt prüfbar', () => {
  const oracle = fixture()
  const benchmark: TrainingSyncBatch['mutations'][number] = {
    kind: 'benchmark', id: 'benchmark', expectedRevision: null,
    payload: { title: 'Zeitlauf', disciplineId: null, retestOn: null },
  }
  const protocol: TrainingSyncBatch['mutations'][number] = {
    kind: 'benchmark-protocol', id: 'protocol-1', expectedRevision: null,
    payload: { benchmarkId: 'benchmark', ordinal: 1, procedure: 'Feste Runde', equipment: 'Stoppuhr', conditions: 'Trockene Bahn',
      score: 'time', capSeconds: 2400, routineVersionId: null, routineSnapshot: null },
  }
  const attempt = {
    kind: 'benchmark-attempt', id: 'attempt', expectedRevision: null,
    payload: { benchmarkId: 'benchmark', protocolId: 'protocol-1', day, variant: 'standard', conditions: 'Trockene Bahn',
      status: 'complete', durationSeconds: 1800, reps: null, rounds: null, loadKg: null, distanceM: 5000,
      workoutId: null, routineResultId: null, createdAt: at },
  } as const
  expect(oracle.write(alice, batch('b-wrong', 0, [benchmark, protocol, { ...attempt,
    payload: { ...attempt.payload, durationSeconds: 2500 },
  }]))).toEqual({ status: 'invalid-relation' })
  expect(oracle.write(alice, batch('b-good', 0, [benchmark, protocol, attempt]))).toEqual({ status: 'applied', revision: 1 })
  expect(oracle.write(alice, batch('edit-protocol', 1, [{ ...protocol, expectedRevision: 1 }]))).toEqual({ status: 'immutable' })
})

test('Wettkampfprofil, Zwischenzeit und Pathway bleiben im eigenen Profil und erlauben keine Prognosedaten', () => {
  const oracle = fixture()
  const parent = { kind: 'competition-profile', id: 'profile', expectedRevision: null,
    payload: { season: '2026', format: 'HYROX', division: 'Open', goalSeconds: 4500 } } as const
  const baseline = { kind: 'competition-baseline', id: 'baseline', expectedRevision: null,
    payload: { profileId: 'profile', day, title: 'Trainingslauf', season: '2026', format: 'HYROX', division: 'Open', resultId: null } } as const
  const split = { kind: 'competition-split', id: 'first', expectedRevision: null,
    payload: { baselineId: 'baseline', segment: 'skiErg', source: 'training', seconds: 230, distanceM: 1000, loadKg: null, context: '' } } as const
  const pathway = { kind: 'pathway', id: 'path', expectedRevision: null,
    payload: { profileId: 'profile', title: 'SkiErg', basisId: 'baseline', linkedBlockId: null,
      retestOn: null, nextTestSlug: null, completionOn: null, retestedOn: null } } as const
  expect(oracle.write(alice, batch('league', 0, [parent, baseline, split, pathway]))).toEqual({ status: 'applied', revision: 1 })
  expect(oracle.write(alice, batch('duplicate-split', 1, [{ ...split, id: 'second' }]))).toEqual({ status: 'invalid-relation' })
  expect(oracle.write(alice, batch('extra-field', 1, [{ ...parent, expectedRevision: 1,
    payload: { ...parent.payload, predictedSeconds: 4300 },
  }]))).toEqual({ status: 'invalid' })
  expect(oracle.activeExport(alice, scope)).toMatchObject({ revision: 1, entries: expect.arrayContaining([expect.objectContaining({ kind: 'competition-split' })]) })
})

test('unbekannte verschachtelte Felder, doppelte Ziele und übergroße Stapel scheitern als ganzer Schreibvorgang', () => {
  const oracle = fixture()
  expect(oracle.write(alice, batch('bad-block', 0, [routineHead, {
    ...routineVersion, payload: { ...routineVersion.payload, blocks: [{ ...plan[0], attachment: 'test-fixture' }] },
  }]))).toEqual({ status: 'invalid' })
  expect(oracle.write(alice, batch('bad-goals', 0, [{
    kind: 'training-context', id: 'context', expectedRevision: null, payload: {
      ...context, goalFocus: [{ testSlug: 'run_5000', intent: 'improve' }, { testSlug: 'run_5000', intent: 'maintain' }],
    },
  }]))).toEqual({ status: 'invalid' })
  expect(oracle.write(alice, batch('too-many-bytes', 0, [{
    kind: 'training-context', id: 'context', expectedRevision: null, payload: { ...context, unknown: 'é'.repeat(140_000) },
  }]))).toEqual({ status: 'invalid' })
  expect(oracle.write(alice, batch('too-many', 0, Array.from({ length: 33 }, () => contextChange(15, null))))).toEqual({ status: 'invalid' })
  expect(oracle.activeExport(alice, scope)).toMatchObject({ revision: 0, entries: [] })
})
