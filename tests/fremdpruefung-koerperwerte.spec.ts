import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { TRAINER, USER } from './syncServer'

/**
 * Fremdprüfung Körperwerte, Profil, Athletenangaben und Trainingsblöcke an `cloud/p0-a5-koerperwerte` d304e49e.
 * Eigene Buchführung neben der App: Jede Eingabe ist eine Fassung und weiss, welche Fassungen das Gerät dabei kannte.
 * Treffen zwei Fassungen aufeinander, die einander nicht kannten, und tragen sie verschiedene Werte, muss gefragt werden.
 * Die Werte sind absichtlich wenige: Derselbe Wert kommt oft wieder. Nachgestellter Server, erfundene Daten.
 *   KYDON_SAAT=1 KYDON_LAEUFE=300 KYDON_NO_SERVER=1 npx playwright test tests/fremdpruefung-koerperwerte.spec.ts --project=phone
 * `KYDON_LAGE=team`: das dritte Gerät gehört der Trainerin ohne Einwilligung; `widerruf`: Einwilligung wechselt. In beiden
 * Lagen zählt für die gesundheitsnahen Felder nur, dass Wert und Kennung nicht hinausgehen und niemand sie verliert.
 */
const DAY = '2026-12-05', AT = `${DAY}T08:00:00.000Z`
type A = StoredAthlete
type Feld = { name: string; area: string; feld: string; werte: unknown[]; liest: (a: A) => unknown; setzt: (a: A, w: never) => Partial<A> }
const bio = (a: A, x: object) => ({ biometrics: a.biometrics.map((b) => ({ ...b, ...x })) })
const block = () => ({ id: 'p1', family: null, phase: 'GPP', startDay: DAY, weeks: 4, sessions: [], completions: [], moves: [], createdAt: AT, updatedAt: AT, name: 'Plan 0' })
const erledigt = (min: number | null) => (min == null ? [] : [{ sessionId: 's1', day: DAY, durationMin: min, rpe: 5, diarySessionId: null, avgHr: null, maxHr: null, feedback: null, pain: false, planDay: null, sets: [], swaps: [] }])
const FELDER: Feld[] = [
  { name: 'Körperfett', area: 'biometrics', feld: 'bodyFatPercent', werte: [14, 15, null], liest: (a) => a.biometrics[0]?.bodyFatPercent ?? null, setzt: (a, w) => bio(a, { bodyFatPercent: w }) },
  { name: 'Gewicht', area: 'biometrics', feld: 'bodyWeightKg', werte: [70, 71, 72], liest: (a) => a.biometrics[0]?.bodyWeightKg ?? null, setzt: (a, w) => bio(a, { bodyWeightKg: w }) },
  { name: 'Grösse', area: 'profile', feld: 'heightCm', werte: [180, 181, null], liest: (a) => a.profile.heightCm ?? null, setzt: (a, w) => ({ profile: { ...a.profile, heightCm: w } }) },
  { name: 'Ruhepuls', area: 'profile', feld: 'restingHr', werte: [50, 51, null], liest: (a) => a.profile.restingHr ?? null, setzt: (a, w) => ({ profile: { ...a.profile, restingHr: w } }) },
  { name: 'Notiz', area: 'athlete', feld: 'notes', werte: ['eins', 'zwei', ''], liest: (a) => a.notes, setzt: (_, w) => ({ notes: w }) },
  { name: 'Name', area: 'athlete', feld: 'name', werte: ['Ada', 'Ada M.', 'A.'], liest: (a) => a.name, setzt: (_, w) => ({ name: w }) },
  { name: 'Planname', area: 'trainingBlocks', feld: 'core', werte: ['Plan 0', 'Plan 1', 'Plan 2'], liest: (a) => (a.trainingBlocks[0] as { name?: string } | undefined)?.name ?? null, setzt: (a, w) => ({ trainingBlocks: a.trainingBlocks.map((b) => ({ ...b, name: w })) }) },
  { name: 'Erledigung', area: 'trainingBlocks', feld: `c:s1|${DAY}`, werte: [30, 45, null], liest: (a) => a.trainingBlocks[0]?.completions[0]?.durationMin ?? null, setzt: (a, w) => ({ trainingBlocks: a.trainingBlocks.map((b) => ({ ...b, completions: erledigt(w) })) as never }) },
]
/** Eine Fassung: ihre Eingaben, und alles, was dabei bekannt war. */
interface Fassung { ids: Set<number>; kennt: Set<number>; wert: unknown }
const kennt = (a: Fassung, b: Fassung) => [...b.ids].every((i) => a.kennt.has(i))
const vereint = (a: Fassung, b: Fassung): Fassung => ({ ids: new Set([...a.ids, ...b.ids]), kennt: new Set([...a.kennt, ...b.kennt]), wert: a.wert })

const saat = Number(process.env.KYDON_SAAT ?? 1), laeufe = Number(process.env.KYDON_LAEUFE ?? 30)


const LAGE = process.env.KYDON_LAGE ?? ''
const NAH = new Set(['Körperfett', 'Ruhepuls'])
/** Was oben von den gesundheitsnahen Feldern steht: Werte und Kennungen. */
/** Eigene Lesung der Kennungen, unabhängig von der App (und ohne deren Datei, die es auf älteren Ständen nicht gibt). */
const kennung = (x: object, feld: string, da: boolean) => {
  const alle = (x as { eintrag?: Record<string, string> }).eintrag ?? {}
  return (feld in alle ? alle[feld] : da ? alle[''] : undefined) || undefined
}
const nahOben = (server: KernServer) => {
  const d = (server.documents.find((x) => x.athlete_id === 'athlete-1')! as unknown as { document: A }).document
  const b = (d.biometrics[0] ?? {}) as { bodyFatPercent?: unknown; restingHr?: unknown }
  return JSON.stringify([b.bodyFatPercent ?? null, b.restingHr ?? null, kennung(b, 'bodyFatPercent', b.bodyFatPercent != null), kennung(b, 'restingHr', b.restingHr != null), d.profile.restingHr ?? null, kennung(d.profile, 'restingHr', d.profile.restingHr != null)])
}
const NICHTS = JSON.stringify([null, null, undefined, undefined, null, undefined])

test(`KW Zufall: drei Geräte, gleiche Werte kommen wieder (${laeufe} Läufe ab ${saat})`, async () => {
  test.setTimeout(0)
  const rot: string[] = []
  let eingaben = 0, fragen = 0, unnoetig = 0, gleichzeitig = 0
  for (let n = saat; n < saat + laeufe; n++) {
    let z = (n * 2654435761) >>> 0
    const w = (m: number) => { z = (Math.imul(z ^ (z >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return (z >>> 8) % m }
    const weg: string[] = []
    const sag = (x: string) => weg.push(x)
    const melde = (was: string) => rot.push(`${n} ${was} | ${weg.join(', ')}`)
    try {
      const server = new KernServer(); server.consentOf(USER, true)
      const start = person('athlete-1', 'Ada', { notes: 'eins', biometrics: [{ id: 'b1', measuredOn: DAY, bodyWeightKg: 70, bodyFatPercent: 14, restingHr: null, createdAt: AT }], trainingBlocks: [block()] } as never)
      const G = [await Geraet.neu(server, storeOf({ ...start, profile: { ...start.profile, heightCm: 180, restingHr: 50 } }))]
      await G[0].sync()
      if (LAGE === 'team') server.pools = { [USER]: USER, [TRAINER]: USER }
      let ja = true
      while (G.length < 3) { const g = await Geraet.neu(server, null, LAGE === 'team' && G.length === 2 ? TRAINER : USER); await g.sync(); G.push(g) }
      const wahl0 = LAGE ? FELDER.filter((f) => !NAH.has(f.name)) : FELDER
      const F = [wahl0[w(wahl0.length)], wahl0[w(wahl0.length)]].filter((f, i, l) => l.indexOf(f) === i)
      let lfd = 1
      const anfang = (f: Feld): Fassung => ({ ids: new Set([0]), kennt: new Set([0]), wert: f.liest(G[0].athlete('athlete-1')!) })
      const hier = F.map((f) => G.map(() => anfang(f))), dort = F.map(anfang), gesehen = F.map((f) => G.map(() => anfang(f)))
      const frage = (g: Geraet, f: Feld) => g.conflicts.find((c) => c.area === f.area && (c.fields.length === 0 || c.fields.includes(f.feld)))
      let halt = false
      const nach = async (i: number) => {
        const vorher = nahOben(server)
        const r = await G[i].sync()
        if (LAGE === 'team' && i === 2 && nahOben(server) !== vorher) melde(`TRAINERIN ÄNDERT GESUNDHEIT: ${vorher} zu ${nahOben(server)}`)
        if (LAGE === 'widerruf' && !ja && nahOben(server) !== NICHTS) melde(`NACH WIDERRUF OBEN: ${nahOben(server)}`)
        if (!r.ok && r.reason) { melde(`Lauf auf ${i}: ${r.reason}`); halt = true; return }
        for (const [k, f] of F.entries()) {
          const L = hier[k][i], S = dort[k], offen = frage(G[i], f)
          const ist = f.liest(G[i].athlete('athlete-1')!)
          if (kennt(S, L)) hier[k][i] = S
          else if (kennt(L, S)) dort[k] = L
          else if (L.wert === S.wert) hier[k][i] = dort[k] = vereint(L, S)
          else { gleichzeitig++; if (!offen) { melde(`OHNE FRAGE ${f.name}: hier ${L.wert}, dort ${S.wert}, jetzt ${ist}`); halt = true; return } }
          if (offen && (kennt(S, L) || kennt(L, S) || L.wert === S.wert)) unnoetig++
          gesehen[k][i] = dort[k]
          if (!offen && ist !== hier[k][i].wert) { melde(`WERT ${f.name} auf ${i}: ${ist}, soll ${hier[k][i].wert}`); halt = true; return }
        }
      }
      for (let s = 0; s < 22 && !halt; s++) {
        const i = w(3), g = G[i], was = w(10)
        if (LAGE && w(3) === 0 && !(LAGE === 'team' && i === 2)) {
          const f = FELDER.filter((x) => NAH.has(x.name))[w(2)], neu = f.werte[w(3)]
          if (!frage(g, f)) { g.edit('athlete-1', (a) => f.setzt(a, neu as never)); sag(`(${f.name}=${neu} auf ${i})`) }
        }
        if (LAGE === 'widerruf' && w(6) === 0) { ja = !ja; server.consentOf(USER, ja); sag(ja ? 'eingewilligt' : 'widerrufen') }
        if (was < 5) {
          const k = w(F.length), f = F[k], alt = hier[k][i].wert, neu = f.werte.filter((x) => x !== alt)[w(2)]
          if (frage(g, f)) continue
          g.edit('athlete-1', (a) => f.setzt(a, neu as never)); eingaben++
          const id = lfd++
          hier[k][i] = { ids: new Set([id]), kennt: new Set([...hier[k][i].kennt, id]), wert: neu }; sag(`${f.name}=${neu} auf ${i}`)
        } else if (was < 9 || g.conflicts.length === 0) { sag(`sync ${i}`); await nach(i) } else {
          const c = g.conflicts[w(g.conflicts.length)], wahl = w(2) ? 'mine' : 'theirs'
          fragen++; sag(`Antwort ${c.area} ${wahl} auf ${i}`)
          if (!(await g.decide(c, wahl))) { melde('Antwort nicht angenommen'); halt = true; break }
          for (const [k, f] of F.entries()) if (c.area === f.area && (c.fields.length === 0 || c.fields.includes(f.feld))) {
            const id = lfd++, S = gesehen[k][i], L = hier[k][i]
            hier[k][i] = wahl === 'theirs' ? S : { ids: new Set([id]), kennt: new Set([...L.kennt, ...S.kennt, id]), wert: L.wert }
          }
        }
      }
      for (let r = 0; r < 6 && !halt; r++) for (let i = 0; i < 3 && !halt; i++) {
        await nach(i)
        while (!halt && G[i].conflicts.length) {
          const c = G[i].conflicts[0]; sag(`Ende: Antwort ${c.area} hier auf ${i}`)
          if (!(await G[i].decide(c, 'mine'))) { melde('Antwort nicht angenommen'); halt = true; break }
          for (const [k, f] of F.entries()) if (c.area === f.area && (c.fields.length === 0 || c.fields.includes(f.feld))) { const id = lfd++; hier[k][i] = { ids: new Set([id]), kennt: new Set([...hier[k][i].kennt, ...gesehen[k][i].kennt, id]), wert: hier[k][i].wert } }
          await nach(i)
        }
      }
      // Danach ist Ruhe: nichts mehr zu senden, und kein Lauf schreibt noch etwas.
      if (!halt) {
        const stand = JSON.stringify(server.documents)
        for (const g of G) await g.sync()
        if (JSON.stringify(server.documents) !== stand) melde('KEINE RUHE: ein Lauf ohne Eingabe schreibt')
        const wartet = G.map((g) => g.k.countPending(g.data)); if (LAGE !== 'widerruf' && wartet.some(Boolean)) melde(`WARTET ${wartet}`)
      }
      if (!halt) for (const f of F) { const alle = G.map((g) => f.liest(g.athlete('athlete-1')!)); if (new Set(alle).size > 1) melde(`UNEINIG ${f.name}: ${alle}`) }
    } catch (e) { melde(`ABBRUCH ${String((e as Error).message).split('\n')[0].slice(0, 160)}`) }
  }
  console.log(`KW ${laeufe} Läufe, ${eingaben} Eingaben, ${gleichzeitig} mal gleichzeitig verschieden, ${fragen} Antworten, ${unnoetig} überflüssige Fragen, rot ${rot.length}`)
  for (const r of rot.slice(0, 12)) console.log('ROT', r)
  expect(rot).toEqual([])
})

type Eintrag = A['biometrics'][number]
const messtag = (id: string, kg: number, fett: number | null): Eintrag => ({ id, measuredOn: DAY, bodyWeightKg: kg, bodyFatPercent: fett, restingHr: null, createdAt: AT })
const drei = async () => {
  const server = new KernServer(); server.consentOf(USER, true)
  const G = [await Geraet.neu(server, storeOf(person('athlete-1', 'Ada', { biometrics: [messtag('b1', 70, 14)] })))]
  await G[0].sync()
  while (G.length < 3) { const g = await Geraet.neu(server); await g.sync(); G.push(g) }
  return { server, G }
}
const fettVon = (g: Geraet) => g.athlete('athlete-1')!.biometrics[0]?.bodyFatPercent

for (const wer of [0, 1])
  for (const wahl of ['mine', 'theirs'] as const)
    test(`KM ganzer Messtag gelöscht und ${wer === 0 ? 'vom selben' : 'von einem anderen'} Gerät gleich wieder eingetragen, daneben ohne Netz geändert (${wahl}): Es wird gefragt`, async () => {
      const { G: [a, b, c] } = await drei()
      c.edit('athlete-1', (x) => ({ biometrics: x.biometrics.map((y) => ({ ...y, bodyFatPercent: 15 })) }))
      a.edit('athlete-1', () => ({ biometrics: [] })); await a.sync(); await b.sync()
      const neu = [a, b][wer]
      neu.edit('athlete-1', () => ({ biometrics: [messtag('b2', 70, 14)] })); await neu.sync()
      await c.sync()
      console.log('KM', JSON.stringify(c.conflicts), fettVon(c))
      expect(c.conflicts.length).toBeGreaterThan(0)
      for (const f of c.conflicts) await c.decide(f, wahl)
      for (let i = 0; i < 3; i++) for (const g of [a, b, c]) await g.sync()
      expect([a, b, c].map(fettVon)).toEqual(Array(3).fill(wahl === 'mine' ? 15 : 14))
    })

/** Nur die Erledigung ändern, alles andere am Block bleibt, wie das Gerät es hat. */
const amBlock = (g: Geraet, extra: object) => g.edit('athlete-1', (a: A) => ({ trainingBlocks: a.trainingBlocks.map((b) => ({ ...b, completions: b.completions.map((c) => ({ ...c, ...extra })) })) }) as unknown as Partial<A>)
const mitBlock = () => ({ trainingBlocks: [{ ...block(), completions: erledigt(30) }] }) as unknown as Partial<A>
for (const [name, extra] of [['Schmerz', { pain: true }], ['Puls', { avgHr: 150 }], ['Dauer (Gegenprobe)', { durationMin: 31 }]] as const) {
  test(`KE ohne Einwilligung ${name} an einer Erledigung geändert: Was oben ankommt`, async () => {
    const server = new KernServer(); server.consentOf(USER, false)
    const erst = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada', mitBlock()))); await erst.sync()
    const g = await Geraet.neu(server); await g.sync()
    const oben = () => JSON.stringify(server.documents.map((d) => (d.document as unknown as A).trainingBlocks))
    const vorher = oben()
    amBlock(g, extra); await g.sync()
    if (name.startsWith('Dauer')) expect(oben()).not.toBe(vorher); else expect(oben()).toBe(vorher)
  })
}
test('KF mit Einwilligung: Schmerz angekreuzt, zurückgenommen, wieder angekreuzt, daneben geändert: Es wird gefragt; nach dem Widerruf bleibt er hier und geht oben weg', async () => {
  const server = new KernServer(); server.consentOf(USER, true)
  const erst = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada', mitBlock()))); await erst.sync()
  const a = await Geraet.neu(server); await a.sync(); amBlock(a, { pain: true }); await a.sync()
  const c = await Geraet.neu(server); await c.sync()
  amBlock(c, { durationMin: 45 })
  amBlock(a, { pain: false }); await a.sync(); amBlock(a, { pain: true }); await a.sync()
  await c.sync()
  expect(c.conflicts).toMatchObject([{ area: 'trainingBlocks' }])
  await c.decide(c.conflicts[0], 'mine'); for (const g of [c, a, c]) await g.sync()
  server.consentOf(USER, false); for (const g of [a, c, a]) await g.sync()
  expect(JSON.stringify(server.documents)).not.toContain('"pain":true')
  for (const g of [a, c]) { expect(g.athlete('athlete-1')!.trainingBlocks[0].completions[0]).toMatchObject({ durationMin: 45, pain: true }); expect(g.conflicts).toEqual([]) }
})
