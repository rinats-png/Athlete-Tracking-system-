import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'
import { USER, filledStore, workout } from './syncServer'

/**
 * Zufallsläufe: zwei oder drei Geräte eines Kontos legen an, ändern und löschen
 * durcheinander, dazwischen Abgleiche, die an jeder Stelle abbrechen können.
 * Danach muss gelten: nichts verloren, nichts Gelöschtes zurück, alle Geräte
 * gleich, und irgendwann schreibt niemand mehr.
 *
 * Jede Saat ist wiederholbar: `KYDON_SAAT=79 npx playwright test tests/sync-zufall.spec.ts`.
 * Mehr Läufe: `KYDON_LAEUFE=300`. Gegen eine NACHBILDUNG des Servers.
 */

const RUNS = Number(process.env.KYDON_LAEUFE ?? 16)
const START = Number(process.env.KYDON_SAAT ?? 1)
const NOW = '2026-12-20T10:00:00.000Z'
type List = 'workouts' | 'results'

/** Feste Folge je Saat (mulberry32). */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const result = (id: string, n: number): StoredAthlete['results'][number] => ({ ...filledStore().athletes[0].results[0], id, createdAt: new Date(Date.parse(NOW) + n * 1000).toISOString() })
const start = () => storeOf(person('athlete-1', 'Ich', { workouts: [workout('w1', 'A'), workout('w2', 'B')], results: [result('r1', 1)] }), person('u-anna', 'Anna'))

/** Was gesundheitsnah ist und ohne Einwilligung nie oben stehen darf. */
const LEAK = /sleep_|"(sleepHours|stress)":\d|"(bodyFatPercent|restingHr)":\d/

async function play(seed: number): Promise<string[]> {
  const next = random(seed)
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(next() * list.length)]
  const server = new KernServer()
  // Ein Drittel ohne Einwilligung, ein Drittel mit, ein Drittel wechselt unterwegs.
  const mode = pick(['ohne', 'mit', 'wechselt'] as const)
  if (mode !== 'ohne') server.consentOf(USER, true)
  const devices = [await Geraet.neu(server, start())]
  await devices[0].sync()
  for (let i = 0; i < 1 + Math.floor(next() * 2); i++) {
    const d = await Geraet.neu(server)
    await d.sync()
    devices.push(d)
  }
  let n = 100
  const made = new Map<string, string>([['workouts/w1', 'athlete-1'], ['workouts/w2', 'athlete-1'], ['results/r1', 'athlete-1']])
  /** Gelöscht; und dabei: von jemandem geändert oder nach einer Rückfrage ausdrücklich behalten. */
  const killed = new Set<string>()
  const decided = new Set<string>()
  const buried = new Set<string>()
  const problems: string[] = []

  const run = async (i: number, faulty: boolean) => {
    const d = devices[i]
    const at = Math.floor(next() * 9)
    const kind = pick(['offline', 'lost', 'stop', 'stopAfter', 500, 'voll'] as const)
    let closed!: () => void
    const close = new Promise<'zu'>((r) => (closed = () => r('zu')))
    d.n = 0
    d.plan = null
    if (faulty && kind === 'voll') d.speicher.max = d.speicher.used + at * 1500
    else if (faulty)
      d.plan = (k): Fehler | undefined => {
        if (k !== at) return undefined
        if (kind === 'stop') closed()
        if (kind === 'stopAfter') setTimeout(closed, 5)
        return kind as Fehler
      }
    const outcome = await Promise.race([d.sync(), close])
    d.plan = null
    d.speicher.max = Infinity
    if (outcome === 'zu') devices[i] = await d.neuGeladen()
  }

  for (let step = 0; step < 30; step++) {
    const d = pick(devices)
    const a = pick(d.data.athletes)
    const what = next()
    const list: List = next() < 0.6 ? 'workouts' : 'results'
    const entry = a[list].length > 0 ? pick(a[list] as { id: string }[]) : null
    const now = new Date().toISOString()
    if (what < 0.25) {
      const id = `${list[0]}${++n}`
      made.set(`${list}/${id}`, a.id)
      d.edit(a.id, (x) => (list === 'workouts' ? { workouts: [...x.workouts, workout(id, `T${n}`)] } : { results: [...x.results, result(id, n)] }))
    } else if (what < 0.34 && a.workouts.length > 0) {
      const { id } = pick(a.workouts)
      decided.add(`workouts/${id}`)
      d.edit(a.id, (x) => ({ workouts: x.workouts.map((w) => (w.id === id ? { ...w, title: `E${++n}`, updatedAt: now } : w)) }))
    } else if (what < 0.5 && entry) {
      killed.add(`${list}/${entry.id}`)
      d.edit(a.id, (x) => ({ [list]: (x[list] as { id: string }[]).filter((e) => e.id !== entry.id) }))
    } else if (what < 0.54) {
      d.act((x) => ({ ...x, athletes: [...x.athletes, person(`u-${++n}`, `N${n}`)] }))
    } else if (what < 0.57 && a.id !== 'athlete-1' && d.data.athletes.length > 1) {
      buried.add(a.id)
      d.removeAthlete(a.id)
    } else if (what < 0.63) {
      const day = pick(['2026-12-05', '2026-12-06'])
      const field = pick(['weightKg', 'sleepHours', 'stress'] as const)
      const value = field === 'weightKg' ? 60 + (++n % 40) : 1 + (++n % 5)
      const fresh = { id: `d${n}`, day, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: now, updatedAt: now }
      d.edit(a.id, (x) => ({ diary: [...x.diary.filter((e) => e.day !== day), { ...(x.diary.find((e) => e.day === day) ?? fresh), [field]: value, updatedAt: now }] }))
    } else if (what < 0.68) {
      const field = pick(['heightCm', 'restingHr'] as const)
      d.edit(a.id, (x) => ({ profile: { ...x.profile, [field]: (field === 'heightCm' ? 150 : 40) + (++n % 30) } }))
    } else if (what < 0.71) {
      const ruleId = pick(['sleep_deviation', 'stale_test'])
      const key = `${ruleId}:${pick(['a', 'b'])}`
      d.edit(a.id, (x) => ({ insightState: [{ key, ruleId, ruleVersion: '1', firstSeenAt: now, lastSeenAt: now, acknowledgedAt: null, dismissedAt: null, cooldownUntil: null }, ...x.insightState.filter((s) => s.key !== key)] }))
    } else if (what < 0.75) {
      const id = a.decisions[0]?.id ?? `e${++n}`
      const trigger = pick(['sleep_below_baseline', 'plateau'] as const)
      const base = { id, decidedOn: '2026-12-05', area: 'other' as const, observation: '', rationale: '', expected: '', reviewOn: null, actual: '', status: 'open' as const, metric: null, createdAt: now, reviewedAt: null }
      d.edit(a.id, (x) => ({ decisions: [{ ...base, trigger, decision: `D${++n}`, updatedAt: now }, ...x.decisions.filter((e) => e.id !== id)] }))
    } else if (what < 0.77 && mode === 'wechselt') server.consentOf(USER, next() < 0.5)
    else await run(devices.indexOf(d), next() < 0.6)
  }
  if (mode === 'wechselt') server.consentOf(USER, false)

  // Alles zur Ruhe kommen lassen; Rückfragen beantwortet der Zufall.
  for (let round = 0; round < 12; round++) {
    for (let i = 0; i < devices.length; i++) {
      await run(i, false)
      for (const c of devices[i].conflicts) {
        const choice = pick(['mine', 'theirs'] as const)
        if ((c.mineGone && choice === 'theirs') || (!c.theirs && choice === 'mine')) decided.add(`${c.area}/${c.id}`)
        await devices[i].decide(c, choice)
      }
    }
  }
  const quiet = server.writes.length
  for (const d of [...devices, ...devices]) {
    const report = await d.sync()
    if (!report.ok) problems.push(`ein ruhiger Lauf scheitert (${mode}): ${JSON.stringify(report)}`)
  }
  if (server.writes.length !== quiet) problems.push(`keine Ruhe: ${server.writes.slice(quiet, quiet + 5)}`)
  for (const d of devices) for (const c of d.conflicts) problems.push(`Rückfrage bleibt: ${c.area}/${c.id}`)

  for (const [key, owner] of made) {
    if (buried.has(owner)) continue
    const [area, id] = key.split('/') as [List, string]
    const there = devices.map((d) => d.data.athletes.some((a) => (a[area] as { id: string }[]).some((e) => e.id === id)))
    if (new Set(there).size > 1) problems.push(`uneinig: ${key} ${there}`)
    else if (!there[0] && !killed.has(key)) problems.push(`verloren: ${key}`)
    else if (there[0] && killed.has(key) && !decided.has(key)) problems.push(`Gelöschtes zurück: ${key}`)
  }
  const shown = devices.map((d) => d.data.athletes.map((a) => `${a.id}:${a.name}:${a.profile.heightCm}:${a.decisions.map((e) => e.decision).sort()}:${a.diary.filter((e) => e.weightKg != null).map((e) => e.day + e.weightKg).sort()}`).sort().join(' '))
  if (new Set(shown).size > 1) problems.push(`Geräte verschieden: ${shown.join(' || ')}`)
  if (mode !== 'mit' && LEAK.test(JSON.stringify([server.documents, server.series]))) problems.push(`gesundheitsnah ohne Einwilligung im Konto (${mode})`)
  return problems.map((p) => `Saat ${seed}: ${p}`)
}

const PARTS = 4
for (let part = 0; part < PARTS; part++) {
  test(`durcheinander und mit Abbrüchen: nichts verloren, nichts zurück, danach Ruhe (${part + 1}/${PARTS})`, async () => {
    const seeds = Array.from({ length: RUNS }, (_, i) => START + i).filter((_, i) => i % PARTS === part)
    test.setTimeout(60_000 + seeds.length * 20_000)
    const problems: string[] = []
    for (const seed of seeds) problems.push(...(await play(seed)))
    expect(problems).toEqual([])
  })
}

/**
 * Der eine offene Fall der Gegenprüfung («gelöschtes Ergebnis zurück», Saat 79):
 * kein Fehler, sondern eine Antwort. Gerät A sendet, erfährt davon nichts mehr
 * und löscht; inzwischen hat B dasselbe Dokument weitergeschrieben. A kann nicht
 * wissen, ob das Ergebnis dort von ihm ist — also fragt es, und was gewählt
 * wird, gilt auf beiden Geräten.
 */
for (const choice of ['mine', 'theirs'] as const) {
  test(`gesendet, Antwort verloren, gelöscht: eine Rückfrage, und «${choice === 'mine' ? 'hier' : 'dort'}» gilt überall`, async () => {
    const server = new KernServer()
    let a = await Geraet.neu(server, start())
    await a.sync()
    const b = await Geraet.neu(server)
    await b.sync()
    a.edit('athlete-1', (x) => ({ results: [...x.results, result('r102', 102)] }))
    let closed!: () => void
    const close = new Promise<void>((r) => (closed = r))
    a.plan = (_n, method) => {
      if (method !== 'PATCH') return undefined
      setTimeout(closed, 5)
      return 'stopAfter'
    }
    await Promise.race([a.sync(), close])
    a = await a.neuGeladen()
    a.edit('athlete-1', (x) => ({ results: x.results.filter((r) => r.id !== 'r102') }))
    await b.sync()
    b.edit('athlete-1', (x) => ({ results: [...x.results, result('r109', 109)] }))
    await b.sync()
    expect(await a.sync()).toMatchObject({ ok: false, conflicts: ['athlete-1'] })
    expect(a.conflicts).toMatchObject([{ area: 'results', id: 'r102', mineGone: true }])
    expect(a.athlete('athlete-1')!.results.map((r) => r.id)).not.toContain('r102')
    await a.decide(a.conflicts[0], choice)
    for (const d of [a, b, a]) expect(await d.sync()).toMatchObject({ ok: true, conflicts: [] })
    for (const d of [a, b]) expect(d.athlete('athlete-1')!.results.map((r) => r.id).sort()).toEqual(choice === 'mine' ? ['r1', 'r109'] : ['r1', 'r102', 'r109'])
  })
}
