import { expect, test } from '@playwright/test'
import { isEmptyEntry } from '../src/domain/diary'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, workout } from './syncServer'

/**
 * Die 129 Verlustabläufe: Auf `e850eea8` ging in jedem davon ein Tageswert still verloren. Zwei Geräte tragen denselben
 * Tag ein, senden zugleich, und dazu geht eine Antwort verloren oder die Verbindung bricht ab. Gefunden durch
 * vollständiges Durchsuchen von 1704 Abläufen. Gegen den nachgebauten Server: keine Abnahme.
 *
 * Schreibweise: Gerät (A, B) und Handlung. W = Gewicht eintragen, S = Schritte eintragen, y = abgleichen,
 * l = abgleichen, die Antwort auf das erste Schreiben geht verloren, x = abgleichen, danach keine Verbindung mehr,
 * h = abgleichen, und genau vor dem ersten Schreiben gleicht das andere Gerät ab, g = wie h, und die Antwort geht verloren.
 */
const ABLAEUFE: string[] = [
  'AW BW Ah Ag', 'AW BW Bh Ag', 'AW BW Ag Ag', 'AW BW Bg Ag', 'AW BW Ah Al', 'AW BW Bh Al', 'AW BW Ag Al', 'AW BW Bg Al',
  'AW BW Ah Ag Ah', 'AW BW Bh Ag Ah', 'AW BW Ag Ag Ah', 'AW BW Bg Ag Ah', 'AW BW Ah Al Ah', 'AW BW Bh Al Ah', 'AW BW Ag Al Ah', 'AW BW Bg Al Ah',
  'AW BW Ah Ag Bh', 'AW BW Bh Ag Bh', 'AW BW Ag Ag Bh', 'AW BW Bg Ag Bh', 'AW BW Ah Bl', 'AW BW Bh Bl', 'AW BW Ag Bl', 'AW BW Bg Bl',
  'AW BW Ah Bl Ah', 'AW BW Bh Bl Ah', 'AW BW Ag Bl Ah', 'AW BW Bg Bl Ah', 'AW BW Ah Al Bh', 'AW BW Bh Al Bh', 'AW BW Ag Al Bh', 'AW BW Bg Al Bh',
  'AW BW Ah Ag Ag', 'AW BW Bh Ag Ag', 'AW BW Ag Ag Ag', 'AW BW Bg Ag Ag', 'AW BW Ah Al Ag', 'AW BW Bh Al Ag', 'AW BW Ag Al Ag', 'AW BW Bg Al Ag',
  'AW BW Ah Ag Bg', 'AW BW Bh Ag Bg', 'AW BW Ag Ag Bg', 'AW BW Bg Ag Bg', 'AW BW Ah Al Bg', 'AW BW Bh Al Bg', 'AW BW Ag Al Bg', 'AW BW Bg Al Bg',
  'AW BW Ah Bl Bh', 'AW BW Bh Bl Bh', 'AW BW Ag Bl Bh', 'AW BW Bg Bl Bh', 'AW BW Ah Bl Ag', 'AW BW Bh Bl Ag', 'AW BW Ag Bl Ag', 'AW BW Bg Bl Ag',
  'AW BW Ah Bl Bg', 'AW BW Bh Bl Bg', 'AW BW Ag Bl Bg', 'AW BW Bg Bl Bg', 'AW BW Ah Ag Al', 'AW BW Bh Ag Al', 'AW BW Ag Ag Al', 'AW BW Bg Ag Al',
  'AW BW Ah Al Al', 'AW BW Bh Al Al', 'AW BW Ag Al Al', 'AW BW Bg Al Al', 'AW BW Ah Ag Bl', 'AW BW Bh Ag Bl', 'AW BW Ag Ag Bl', 'AW BW Bg Ag Bl',
  'AW BW Ah Al Bl', 'AW BW Bh Al Bl', 'AW BW Ag Al Bl', 'AW BW Bg Al Bl', 'AW BW Ah Ag Ax', 'AW BW Bh Ag Ax', 'AW BW Ag Ag Ax', 'AW BW Bg Ag Ax',
  'AW BW Ah Al Ax', 'AW BW Bh Al Ax', 'AW BW Ag Al Ax', 'AW BW Bg Al Ax', 'AW BW Ah Ag Bx', 'AW BW Bh Ag Bx', 'AW BW Ag Ag Bx', 'AW BW Bg Ag Bx',
  'AW BW Ah Al Bx', 'AW BW Bh Al Bx', 'AW BW Ag Al Bx', 'AW BW Bg Al Bx', 'AW BW Ah Bl Al', 'AW BW Bh Bl Al', 'AW BW Ag Bl Al', 'AW BW Bg Bl Al',
  'AW BW Ah Bl Bl', 'AW BW Bh Bl Bl', 'AW BW Bg Bl Bl', 'AW BW Ah Bl Ax', 'AW BW Bh Bl Ax', 'AW BW Ag Bl Ax', 'AW BW Bg Bl Ax', 'AW BW Ah Bl Bx',
  'AW BW Bh Bl Bx', 'AW BW Bg Bl Bx', 'AW BW Ah Ag Ay', 'AW BW Bh Ag Ay', 'AW BW Ag Ag Ay', 'AW BW Bg Ag Ay', 'AW BW Ah Al Ay', 'AW BW Bh Al Ay',
  'AW BW Ag Al Ay', 'AW BW Bg Al Ay', 'AW BW Ah Ag By', 'AW BW Bh Ag By', 'AW BW Ag Ag By', 'AW BW Bg Ag By', 'AW BW Ah Al By', 'AW BW Bh Al By',
  'AW BW Ag Al By', 'AW BW Bg Al By', 'AW BW Ah Bl Ay', 'AW BW Bh Bl Ay', 'AW BW Ag Bl Ay', 'AW BW Bg Bl Ay', 'AW BW Ah Bl By', 'AW BW Bh Bl By',
  'AW BW Bg Bl By',
]
const TAG = '2026-12-20'
const JETZT = `${TAG}T08:00:00.000Z`
type Feld = 'weightKg' | 'steps'
const schreibt = (m: string, u: string) => m !== 'GET' && /athlete_series|push_series/.test(u)
const tag = (a: StoredAthlete) => a.diary.filter((e) => e.day === TAG)

/** Meldet jeden getippten Wert, der am Ende nirgends steht und den keine Frage je zeigte. */
async function spiele(ablauf: string, wahl: 'mine' | 'theirs') {
  const server = new KernServer()
  server.consentOf(USER, true)
  const g = [await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { workouts: [workout('w', 'W')] }))), await Geraet.neu(server)]
  for (const d of g) await d.sync()
  let n = 0
  const getippt: { feld: Feld; v: number }[] = []
  const gezeigt = new Set<number>()
  const setze = (d: Geraet, feld: Feld) => {
    const v = (feld === 'steps' ? 5000 : 60) + ++n
    getippt.push({ feld, v })
    d.edit('athlete-1', (a) => {
      const alt = a.diary.find((e) => e.day === TAG)
      const neu = { ...(alt ?? { id: `d-${n}`, day: TAG, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: JETZT }), [feld]: v, updatedAt: JETZT }
      const rest = a.diary.filter((e) => e !== alt)
      return { diary: isEmptyEntry(neu) ? rest : [...rest, neu] }
    })
  }
  const gleicheAb = async (d: Geraet, art: string, anderes: Geraet) => {
    let schreiben = 0
    let schon = false
    if ('hg'.includes(art))
      d.vor = (async (m: string, u: string) => {
        if (schon || !schreibt(m, u)) return
        schon = true
        await anderes.sync()
      }) as typeof d.vor
    d.plan = ((_n: number, m: string, u: string) => {
      if (art === 'x' && schreiben > 0) return 'offline'
      return schreibt(m, u) && schreiben++ === 0 && 'lg'.includes(art) ? 'lost' : undefined
    }) as typeof d.plan
    await d.sync()
    d.vor = null as unknown as typeof d.vor
    d.plan = null as unknown as typeof d.plan
  }
  for (const [wer, was] of ablauf.split(' ')) {
    const d = g['AB'.indexOf(wer)]
    if (was === 'W') setze(d, 'weightKg')
    else if (was === 'S') setze(d, 'steps')
    else await gleicheAb(d, was, g['BA'.indexOf(wer)])
  }
  for (let i = 0; i < 3; i++) for (const d of g) await d.sync()
  for (let runde = 0; runde < 6 && g.some((d) => d.conflicts.length); runde++) {
    const d = g.find((x) => x.conflicts.length)!
    for (const c of [...d.conflicts]) {
      for (const e of [...tag(d.athlete('athlete-1')!), c.theirs as { weightKg?: number; steps?: number } | null]) for (const feld of ['weightKg', 'steps'] as const) if (typeof e?.[feld] === 'number') gezeigt.add(e[feld])
      await d.decide(c, wahl)
    }
    for (let i = 0; i < 2; i++) for (const e of g) await e.sync()
  }
  const konto = server.series.filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => r.payload as Record<Feld, unknown>)
  const da = (feld: Feld, v: number) => [...g.flatMap((d) => tag(d.athlete('athlete-1')!)), ...konto].some((e) => e[feld] === v)
  const probleme = getippt.filter(({ feld, v }) => !da(feld, v) && !gezeigt.has(v)).map(({ feld, v }) => `${feld} ${v} still weg`)
  if (g.some((d) => d.conflicts.length)) probleme.push('eine Frage bleibt offen')
  for (const feld of new Set(getippt.map((e) => e.feld))) {
    if (konto.length !== 1 || konto[0][feld] == null) probleme.push(`${feld}: im Konto kein eindeutiger Wert (${konto.length} Zeilen)`)
    if (g.some((d) => tag(d.athlete('athlete-1')!)[0]?.[feld] !== konto[0]?.[feld])) probleme.push(`${feld}: Gerät und Konto uneinig`)
  }
  return probleme
}

test('die Liste ist vollständig und ohne Doppelte', () => {
  expect(ABLAEUFE).toHaveLength(129)
  expect(new Set(ABLAEUFE).size).toBe(129)
})

// In Gruppen: Jedes Gerät lädt den Abgleich neu, und ein Prüflauf darf nicht zu viel Speicher halten.
const JE = 22
for (const wahl of ['mine', 'theirs'] as const)
  for (let von = 0; von < ABLAEUFE.length; von += JE)
    test(`Verlustabläufe ${von + 1} bis ${Math.min(von + JE, ABLAEUFE.length)}, Antwort «${wahl === 'mine' ? 'hier' : 'dort'}»: nichts geht still verloren`, async () => {
      test.setTimeout(170_000)
      const rot: string[] = []
      for (const a of ABLAEUFE.slice(von, von + JE)) {
        const p = await spiele(a, wahl)
        if (p.length) rot.push(`${a}: ${p.join('; ')}`)
      }
      expect(rot).toEqual([])
    })
