import { expect, test } from '@playwright/test'
import { pushFunktion, type Row } from './pushFunktion'

/**
 * Mehr Konten, als der Dienst auf einmal herausgibt: jeder Fällige bekommt seine Meldung, das Älteste zuerst, und
 * was ein Lauf nicht schafft, holt der nächste nach. Die Function läuft echt, die Datenbank ist nachgestellt;
 * am echten Dienst: `tests/real/push-menge.real.ts`.
 */

const nr = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`
const vor = (minuten: number) => new Date(Date.now() - minuten * 60_000).toISOString().replace('Z', '000+00:00')

/** So viel von PostgREST, wie die Function braucht, samt seiner Obergrenze. */
class Dienst {
  t: Record<string, Row[]> = { push_due: [], push_agenda: [], push_training: [], push_subscriptions: [], push_log: [] }
  stoerung: ((method: string, table: string) => boolean) | null = null
  constructor(private readonly max = 1000) {}

  private passt(row: Row, key: string, value: string): boolean {
    if (key === 'or') return [...value.matchAll(/and\(((?:[^()"]|"[^"]*")*)\)/g)].some(([, all]) => [...all.matchAll(/(\w+)\.(eq|gt)\."([^"]*)"/g)].every(([, k, op, w]) => this.passt(row, k, `${op}.${w}`)))
    const [op, ...rest] = value.split('.')
    const arg = rest.join('.')
    const [a, b] = key.endsWith('_at') ? [Date.parse(String(row[key])), Date.parse(arg)] : [String(row[key]), arg]
    if (op === 'eq') return a === b
    if (op === 'gt') return a > b
    if (op === 'gte') return a >= b
    if (op === 'lt') return a < b
    if (op === 'lte') return a <= b
    if (op === 'in') return arg.slice(1, -1).split(',').includes(String(row[key]))
    if (op === 'cs') return arg.slice(1, -1).split(',').every((w) => (row[key] as string[]).includes(w))
    throw new Error(`Filter ${op} nicht nachgebildet`)
  }

  fetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input))
    const method = init?.method ?? 'GET'
    const name = url.pathname.split('/').pop()!
    if (this.stoerung?.(method, name)) return Response.json({ message: 'x' }, { status: 500 })
    const table = this.t[name]
    const body = init?.body ? (JSON.parse(String(init.body)) as Row | Row[]) : null
    if (method === 'POST') {
      for (const r of [body].flat() as Row[]) table?.push({ created_at: new Date().toISOString(), ...r })
      return new Response(null, { status: 201 })
    }
    let rows = table.filter((r) => [...url.searchParams].every(([k, v]) => ['select', 'order', 'limit'].includes(k) || this.passt(r, k, v)))
    if (method === 'PATCH') rows.forEach((r) => Object.assign(r, body))
    if (method === 'DELETE') this.t[name] = table.filter((r) => !rows.includes(r))
    if (method === 'HEAD') return new Response(null, { headers: { 'content-range': `*/${rows.length}` } })
    if (method !== 'GET') return new Response(null, { status: 204 })
    const order = url.searchParams.get('order')?.split(',').map((o) => o.split('.')[0]) ?? []
    rows = [...rows].sort((x, y) => { for (const k of order) if (x[k] !== y[k]) return String(x[k]) < String(y[k]) ? -1 : 1; return 0 })
    return Response.json(rows.slice(0, Math.min(this.max, Number(url.searchParams.get('limit') ?? Infinity))))
  }

  geraet(user: number, id = user, topics = ['due', 'agenda', 'release', 'activity', 'weekly', 'plan']) {
    this.t.push_subscriptions.push({ id: nr(id), user_id: nr(user), endpoint: `https://geraet/${id}`, p256dh: 'x', auth: 'x', locale: 'de', topics })
  }
}
const folge = (n: number, ab = 0) => Array.from({ length: n }, (_, i) => i + ab)
const adressen = (n: number, ab = 0) => folge(n, ab).map((i) => `https://geraet/${i}`).sort()
const an = (p: Awaited<ReturnType<typeof pushFunktion>>) => p.gesendet.map((s) => s.endpoint).sort()

for (const art of ['push_due', 'push_agenda'] as const)
  test(`${art}: 1200 schon Gemeldete verdrängen den einen Fälligen nicht`, async () => {
    const d = new Dienst()
    for (const i of folge(1200)) d.t[art].push({ user_id: nr(i), kind: 'competition', due_at: vor(9000 - i), sent_for: vor(9000 - i) })
    for (const r of d.t[art]) r.sent_for = r.due_at
    d.t[art].push({ user_id: nr(5000), kind: 'competition', due_at: vor(1), sent_for: null })
    d.geraet(5000)
    const p = await pushFunktion(d.fetch)
    expect((await p.ruf('due')).status).toBe(200)
    expect(an(p)).toEqual(['https://geraet/5000'])
    await p.ruf('due')
    expect(p.gesendet.length, 'und nur einmal').toBe(1)
  })

test('push_due: 1300 Fällige bekommen alle ihre Meldung, das Älteste zuerst', async () => {
  const d = new Dienst()
  for (const i of folge(1300)) { d.t.push_due.push({ user_id: nr(i), due_at: vor(1 + i), sent_for: null }); d.geraet(i) }
  const p = await pushFunktion(d.fetch)
  const { body } = await p.ruf('due')
  expect(an(p)).toEqual(adressen(1300))
  expect(body.users).toBe(1300)
  expect(p.gesendet.slice(0, 100).map((s) => s.endpoint).sort(), 'die ersten hundert sind die ältesten hundert').toEqual(adressen(100, 1200))
})

test('push_due: reicht die Zeit nicht, macht der nächste Lauf weiter und fängt nicht vorne an', async () => {
  const d = new Dienst()
  for (const i of folge(600)) { d.t.push_due.push({ user_id: nr(i), due_at: vor(1000 - i), sent_for: null }); d.geraet(i) }
  const eins = await pushFunktion(d.fetch)
  eins.grenze.sendungen = 350
  await Promise.race([eins.ruf('due'), new Promise((r) => setTimeout(r, 4_000))])
  expect(eins.gesendet.length).toBe(350)
  const zwei = await pushFunktion(d.fetch)
  await zwei.ruf('due')
  const alle = [...an(eins), ...an(zwei)]
  expect([...new Set(alle)].sort()).toEqual(adressen(600))
  expect(alle.length, 'doppelt höchstens der angefangene Schritt').toBeLessThanOrEqual(700)
})

test('push_due: lassen sich die Geräte nicht lesen, gilt nichts als gemeldet', async () => {
  const d = new Dienst()
  d.t.push_due.push({ user_id: nr(1), due_at: vor(5), sent_for: null })
  d.geraet(1)
  d.stoerung = (m, t) => m === 'GET' && t === 'push_subscriptions'
  const p = await pushFunktion(d.fetch)
  expect((await p.ruf('due')).status).toBe(500)
  d.stoerung = null
  await p.ruf('due')
  expect(an(p)).toEqual(['https://geraet/1'])
})

test('training: 1300 Erinnerungen, keine wird ungesendet gelöscht; Verfallenes geht ohne Nachricht', async () => {
  const d = new Dienst()
  for (const i of folge(1300)) { d.t.push_training.push({ user_id: nr(i), due_at: vor(5) }); d.geraet(i) }
  // Zwei Zeitpunkte desselben Kontos sind eine Nachricht.
  d.t.push_training.push({ user_id: nr(3), due_at: vor(1) }, { user_id: nr(9000), due_at: vor(300) }, { user_id: nr(9001), due_at: vor(-60) })
  d.geraet(9000)
  d.geraet(9001)
  const p = await pushFunktion(d.fetch)
  await p.ruf('training')
  expect(an(p)).toEqual(adressen(1300))
  expect(d.t.push_training.map((r) => r.user_id), 'nur das Künftige steht noch').toEqual([nr(9001)])
})

test('training: reicht die Zeit nicht, steht das Ungesendete noch da', async () => {
  const d = new Dienst()
  for (const i of folge(300)) { d.t.push_training.push({ user_id: nr(i), due_at: vor(5) }); d.geraet(i) }
  const p = await pushFunktion(d.fetch)
  p.grenze.sendungen = 150
  await Promise.race([p.ruf('training'), new Promise((r) => setTimeout(r, 3_000))])
  expect(d.t.push_training.length).toBe(200)
})

test('weekly: jedes Gerät einmal, auch das zweite desselben Kontos; ein zweiter Lauf schickt nichts', async () => {
  const d = new Dienst()
  for (const i of folge(1200)) d.geraet(i)
  // Das zweite Gerät von Konto 0 steht am anderen Ende der Liste.
  d.geraet(0, 1200)
  d.geraet(7000, 7000, ['due'])
  const p = await pushFunktion(d.fetch)
  const { body } = await p.ruf('weekly')
  expect(an(p)).toEqual(adressen(1201))
  expect(body.users).toBe(1200)
  await p.ruf('weekly')
  expect(p.gesendet.length).toBe(1201)
})

for (const [action, mehr] of [['release', { releaseId: '2026-12-24' }], ['broadcast', { title: 'T', body: 'B' }]] as const)
  test(`${action}: 1200 Geräte, jedes genau einmal`, async () => {
    const d = new Dienst()
    for (const i of folge(1200)) d.geraet(i)
    const p = await pushFunktion(d.fetch)
    expect((await p.ruf(action, mehr)).status).toBe(200)
    expect(an(p)).toEqual(adressen(1200))
  })
