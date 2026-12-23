import path from 'node:path'
import { expect, test } from '@playwright/test'
import { build } from 'vite'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock, StoredWorkout } from '../src/lib/store/localStore'
import type { Booker } from '../src/features/workout/bookUnit'

/**
 * Eine Einheit sichern, deren Termin schon erledigt ist (`saveForgotten.ts`):
 * Training und Beschwerden sind zwei Schritte, und der Bestand kann zwischen
 * ihnen zumachen. Danach wird es noch einmal versucht. Dabei darf nichts
 * doppelt stehen und nichts fehlen. Der Quelltext der App, ohne Browser.
 */
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
type Saver = typeof import('../src/features/workout/saveForgotten')
const ROOT = path.resolve(import.meta.dirname, '..')
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

let bundle: Promise<string> | null = null
const source = () => (bundle ??= (async () => {
  const out = await build({
    root: ROOT, configFile: false, envFile: false, logLevel: 'error', publicDir: false,
    resolve: { alias: { '@': path.join(ROOT, 'src') } },
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [{ name: 'ohne-texte', enforce: 'pre', resolveId: (id) => (id === '@/i18n' ? '\0texte' : null), load: (id) => (id === '\0texte' ? 'export const loadExtra = async () => {}' : null) }],
    build: { write: false, minify: false, target: 'es2022', lib: { entry: path.join(ROOT, 'src/features/workout/saveForgotten.ts'), formats: ['iife'], name: 'KERN' }, rollupOptions: { output: { inlineDynamicImports: true } } },
  })
  return ((Array.isArray(out) ? out[0] : out) as { output: { type: string; code?: string }[] }).output.find((o) => o.type === 'chunk')!.code!
})())

function storage(): Storage {
  const m = new Map<string, string>()
  return { get length() { return m.size }, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null }
}

async function scene() {
  const now = `${day(-20)}T08:00:00.000Z`
  const r = addOwnSession(createOwnBlock({ id: 'b', name: 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-14), now }), { id: 's', day: new Date(`${day(0)}T12:00:00Z`).getUTCDay() || 7, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  const done = { sessionId: 's', day: day(0), durationMin: 45, rpe: 7, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay: null, sets: [], swaps: [] }
  const person = { id: 'a', trainingBlocks: [{ ...r.block, completions: [done] } as StoredTrainingBlock], workouts: [] as StoredWorkout[] }
  const local = storage()
  const at = Date.now() - 60_000
  const unit: Any = { v: 1, kind: 'plan', title: 'Krafttag', path: `/plan/heute?s=s&d=${day(0)}`, athleteId: 'a', startedAt: at - 1_200_000, lastActiveAt: at, pausedAt: null, pausedMs: 0, restEnd: null, data: { sets: [{ part: 0, exerciseId: null, name: 'Kreuzheben', set: 1, reps: 5, weightKg: 100, rir: 2 }], finish: { rpe: 6, minutes: 20, feedback: 4, pain: true } } }
  local.setItem('kydon.workout.active.v1', JSON.stringify(unit))
  const kern = new Function('window', 'localStorage', 'sessionStorage', 'navigator', 'document', `${await source()}\n;return KERN`)(Object.assign(new EventTarget(), { localStorage: local, location: { pathname: '/' } }), local, storage(), { onLine: true, language: 'de' }, undefined) as Saver
  /** Was der Bestand gerade annimmt. */
  const takes = { workout: true, report: true }
  const app = () => ({
    athletes: [person], activeAthleteId: 'a',
    completePlannedSession: () => { throw new Error('der Termin ist schon erledigt') },
    addPlanReport: (_a: string, _b: string, c: Any) => { if (takes.report) person.trainingBlocks[0].completions.push(c); return takes.report },
  }) as unknown as Booker
  const save = () => kern.saveForgotten(unit, async (w) => { if (!takes.workout) return 'lost'; person.workouts = [...person.workouts.filter((x) => x.id !== w.id), w]; return null }, { app, manual: true })
  const pains = () => person.trainingBlocks[0].completions.filter((c) => c.pain).length
  const waiting = () => (JSON.parse(local.getItem('kydon.workout.reports.v1') ?? '[]') as Any[]).filter((x) => x.pain).length
  return { save, takes, pains, waiting, person, running: () => local.getItem('kydon.workout.active.v1') != null }
}

test('Termin schon erledigt, das Training wird erst beim zweiten Versuch angenommen: die Beschwerden stehen einmal da', async () => {
  const s = await scene()
  s.takes.workout = false
  expect(await s.save()).toBe(false)
  expect(s.running(), 'nichts verschwindet').toBe(true)
  s.takes.workout = true
  expect(await s.save()).toBe(true)
  expect([s.pains(), s.waiting(), s.person.workouts.length]).toEqual([1, 0, 1])
  expect(s.running()).toBe(false)
})

test('Termin schon erledigt, die Beschwerden werden nicht angenommen: gemerkt statt verloren, das Training nicht doppelt', async () => {
  const s = await scene()
  s.takes.report = false
  await s.save()
  s.takes.report = true
  await s.save()
  expect(s.pains() + s.waiting()).toBe(1)
  expect(s.person.workouts).toHaveLength(1)
  expect(s.running()).toBe(false)
})
