import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { TRAINER, USER, workout } from './syncServer'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { aufServer, inhalt } from './zusageHilfen'

/**
 * Fremdprüfung TW-c an `cloud/p0-kontowechsel` d1a57039: Nachbarlagen und eine Zufallsreihe
 * mit zwei Geräten eines Kontos im Team. Nachgestellter Server, erfundene Daten.
 *   KYDON_SAAT=1 KYDON_LAEUFE=500 KYDON_NO_SERVER=1 npx playwright test tests/fremdpruefung-teamzufall.spec.ts --project=phone
 */
const now = () => new Date().toISOString()
const pause = () => new Promise((r) => setTimeout(r, 5))
const lab = (id: string, at = now()): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: inhalt(id), createdAt: at, updatedAt: at })
let key: HealthKeys
test.beforeAll(async () => { key = (await deriveKey('K7M2-9XQR-ABCD-EFGH-JKMN-NPQR', newSalt()))! })
const ok = async (g: Geraet) => { for (let i = 0; i < 2; i++) expect((await g.syncHealth(key)).ok).toBe(true) }
const wer = (g: Geraet, name = 'Ada') => g.data.athletes.find((a) => a.name === name)!
const labs = (g: Geraet, name = 'Ada') => wer(g, name).health.labs.map((l) => l.id).sort()
const tut = (g: Geraet, fn: (h: StoredAthlete['health']) => StoredAthlete['health'], name = 'Ada') => {
  const { id, health } = wer(g, name)
  g.edit(id, (a) => ({ health: changeHealth(a.health, fn, now()) }))
  g.k.nebenwege.noteHealthChange(id, health, wer(g, name).health)
}
const widerruft = (g: Geraet) => tut(g, (h) => withdrawConsent(h, 'lab', now()))
const wechsel = async (g: Geraet) => { for (let i = 0; i < 3; i++) await g.sync(); await pause() }

const ada = () => person('athlete-1', 'Ada', { workouts: [workout('w-ada', 'Lauf')] })
const trainerin = () => person('athlete-1', 'Trainerin', { createdAt: '2026-11-03T08:15:00.123Z' })
const LAGEN = [
  ['unter ihrer Kennung', () => [person('b2', 'Bea')]],
  ['unter einer neuen Kennung', () => [trainerin(), person('b2', 'Bea')]],
] as const

async function neuesGeraet(server: KernServer, ...leute: StoredAthlete[]) {
  const g = await Geraet.neu(server, leute.length > 0 ? storeOf(...leute) : null)
  g.k.openTabFor(USER)
  g.k.claimStore(USER)
  return g
}
/** Ada mit zwei Befunden im eigenen Konto; das Team steht. Noch ist niemand dort. */
async function vorher(dort: StoredAthlete[]) {
  const server = new KernServer()
  const g = await neuesGeraet(server, ada())
  tut(g, (h) => grantConsent(h, 'lab', now()))
  tut(g, (h) => ({ ...h, labs: [lab('adas'), lab('zwei')] }))
  await ok(g)
  expect((await g.sync()).ok).toBe(true)
  server.pools[TRAINER] = TRAINER
  const t = await Geraet.neu(server, storeOf(...dort), TRAINER)
  expect((await t.sync()).ok).toBe(true)
  const mitnehmen = async () => {
    g.speicher.setItem('kydon.team.carry', 'carry')
    server.pools[USER] = TRAINER
    await wechsel(g)
    expect(g.data.athletes.map((a) => a.name).sort()).toEqual([...dort.map((a) => a.name), 'Ada'].sort())
  }
  const zurueck = async (...geraete: Geraet[]) => {
    server.pools[USER] = USER
    for (const x of geraete) {
      await wechsel(x)
      expect(x.data.athletes.map((a) => [a.id, a.name])).toEqual([['athlete-1', 'Ada']])
      await ok(x)
    }
  }
  return { server, g, t, mitnehmen, zurueck }
}
const eigeneZeilen = (server: KernServer) => [...new Set(server.health.filter((r) => !r.deleted_at).map((r) => String(r.athlete_id)))]

/** Nicht mehr im Bestand, aber noch als Sicherung auf dem Gerät. */
const gesichert = (g: Geraet, id: string) => { for (const [k, d] of g.ablage) if (JSON.stringify(d).includes(id)) return k.replace(/:.*/, ''); return null }
const zeig = (was: string, g: Geraet, server: KernServer) => console.log(was, JSON.stringify(g.data.athletes.map((a) => [a.id, a.name, a.health.labs.map((l) => l.id), a.workouts.length])), g.conflicts.length, 'fragen |', eigeneZeilen(server).join(' '))

for (const alt of [false, true]) test(`TW1 Ada ist im Team athlete-1, wird dort gelöscht, und jemand anderes kommt als athlete-1 (${alt ? 'vor' : 'nach'} der Löschung angelegt): Sein Widerruf auf ihrem Gerät lässt ihre Zeilen in Ruhe`, async () => {
  const { server, g, t, mitnehmen, zurueck } = await vorher([person('b2', 'Bea')])
  await mitnehmen(); await ok(g)
  await t.sync(); t.removeAthlete('athlete-1'); await t.sync(); await g.sync()
  for (const c of g.conflicts) await g.decide(c, 'theirs')
  await g.sync()
  zeig('TW1 gelöscht', g, server)
  // Ein weiteres Mitglied nimmt seinen Bestand mit, angelegt nach Adas Löschung oder davor.
  const DRITT = '00000000-0000-4000-8000-0000000000c3'
  const c = await Geraet.neu(server, storeOf(person('athlete-1', 'Cem', { createdAt: alt ? '2026-10-01T07:00:00.000Z' : new Date(Date.now() + 5).toISOString(), workouts: [workout('w-cem', 'Rad')] })), DRITT)
  server.pools[DRITT] = DRITT
  c.k.openTabFor(DRITT); c.k.claimStore(DRITT)
  console.log('TW1 Cem erst', JSON.stringify(await c.sync()), c.data.athletes.map((a) => a.name).join()); await pause()
  c.speicher.setItem('kydon.team.carry', 'carry'); server.pools[DRITT] = TRAINER
  await wechsel(c)
  for (const x of c.conflicts) await c.decide(x, 'mine')
  await wechsel(c); await wechsel(g)
  zeig('TW1 mit Cem', g, server); zeig('TW1 bei Cem', c, server)
  await ok(g)
  expect(labs(g, 'Cem')).toEqual([])
  tut(g, (h) => grantConsent(h, 'lab', now()), 'Cem'); await ok(g); await pause()
  tut(g, (h) => withdrawConsent(h, 'lab', now()), 'Cem'); await ok(g)
  expect(await aufServer(server, key, 'adas')).toBe(true)
  await zurueck(g); expect(labs(g)).toEqual(['adas', 'zwei'])
})

for (const [wie, eintrag] of [['mit gemeinsamem Eintrag', true], ['nur Gesundheitsangaben, kein Eintrag', false]] as const)
  test(`TW4 im Team umbenannt, ${wie}: Widerruf auf dem zweiten Gerät`, async () => {
    const { server, g, t, mitnehmen } = await vorher([person('b2', 'Bea')])
    if (!eintrag) { g.edit('athlete-1', () => ({ workouts: [] })); await wechsel(g) }
    const b = await neuesGeraet(server); await wechsel(b); await ok(b)
    await mitnehmen(); await ok(g)
    await t.sync(); t.edit('athlete-1', () => ({ name: 'Ada M.' })); await t.sync()
    console.log('TW4 Dokumente', JSON.stringify(server.documents.filter((d) => d.athlete_id === 'athlete-1').map((d) => [d.owner_id === USER ? 'eigenes' : 'Team', (d.document as { name: string }).name, Object.entries(d.document as object).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k}:${(v as unknown[]).length}`).join(' ')])))
    await wechsel(b); await ok(b); zeig(`TW4 ${wie}`, b, server)
    const hier = b.data.athletes.find((a) => a.name === 'Ada M.')!
    expect.soft(hier.health.labs.length, 'ihre Befunde stehen bei ihr').toBe(2)
    tut(b, (h) => withdrawConsent(h, 'lab', now()), 'Ada M.'); await ok(b); await ok(g)
    expect(await aufServer(server, key, 'adas')).toBe(false)
  })

test('TW2 die Trainerin hat ihre erste Person gelöscht, nachdem Ada angelegt wurde: Ada kommt mit', async () => {
  const { server, g, t, zurueck } = await vorher([trainerin(), person('b2', 'Bea')])
  t.removeAthlete('athlete-1'); await t.sync()
  g.speicher.setItem('kydon.team.carry', 'carry'); server.pools[USER] = TRAINER
  await wechsel(g); zeig('TW2', g, server)
  expect.soft(g.data.athletes.map((a) => a.name).sort()).toEqual(['Ada', 'Bea'])
  await ok(g)
  await zurueck(g); expect(labs(g)).toEqual(['adas', 'zwei'])
})

for (const [wie, dort] of LAGEN)
  test(`TW3 ${wie}: aus dem Team gelöscht, zurück, noch einmal mitgenommen, dann widerrufen`, async () => {
    const { server, g, t, mitnehmen, zurueck } = await vorher(dort())
    await mitnehmen(); await ok(g)
    const { id } = wer(g)
    await t.sync(); t.removeAthlete(id); await t.sync(); await g.sync()
    for (const c of g.conflicts) await g.decide(c, 'theirs')
    await g.sync(); await zurueck(g)
    g.speicher.setItem('kydon.team.carry', 'carry'); server.pools[USER] = TRAINER
    await wechsel(g); await ok(g); zeig('TW3 wieder da', g, server)
    const hier = g.data.athletes.find((a) => a.name === 'Ada')
    expect.soft(hier, 'Ada ist im Team').toBeTruthy()
    if (hier) { console.log('TW3 Fragen', JSON.stringify(g.conflicts)); widerruft(g); await ok(g); console.log('TW3 vor der Antwort noch da', await aufServer(server, key, 'adas')); for (const c of g.conflicts) await g.decide(c, 'mine'); await wechsel(g); await ok(g); zeig('TW3 beantwortet', g, server); expect(await aufServer(server, key, 'adas')).toBe(false) }
    else { await zurueck(g); expect(labs(g)).toEqual(['adas', 'zwei']) }
  })

/** `KYDON_NAMEN=1`: Die Trainerin benennt zwischendurch um. */
const MIT_NAMEN = process.env.KYDON_NAMEN === '1'
const saat = Number(process.env.KYDON_SAAT ?? 1), laeufe = Number(process.env.KYDON_LAEUFE ?? 40)
test(`TZ Zufall: zwei Geräte, Beitritt, Austritt, Löschen, Widerruf (${laeufe} Läufe ab ${saat})`, async () => {
  test.setTimeout(0)
  const rot: string[] = []
  const sicher: Record<string, number> = {}
  let geprueft = 0, geloescht = 0, imTeamWiderrufen = 0
  for (let n = saat; n < saat + laeufe; n++) {
    let z = (n * 2654435761) >>> 0
    const w = (m: number) => { z = (Math.imul(z ^ (z >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return (z >>> 8) % m }
    const weg: string[] = []
    const sag = (x: string) => weg.push(x)
    try {
      const { server, g, t } = await vorher(LAGEN[w(2)][1]())
      const b = await neuesGeraet(server); await wechsel(b); await ok(b)
      const G = [g, b], da = new Set(['adas', 'zwei']), tot = new Set<string>(), ihre = new Set<string>(), ihreTot = new Set<string>()
      let team = false, lfd = 0
      const hat = (x: Geraet, name: string) => x.data.athletes.find((a) => a.name.replace(/ M\.\d+$/, '') === name)
      for (let s = 0; s < 14; s++) {
        const i = w(2), x = G[i], was = w(MIT_NAMEN ? 12 : 10), name = w(4) === 0 ? 'Trainerin' : 'Ada', p = hat(x, name)
        if (was >= 10) {
          // Die Trainerin benennt um, wen sie im Team sieht.
          await t.sync(); const dort = hat(t, name)
          if (dort) { const neu = `${name} M.${lfd++}`; t.edit(dort.id, () => ({ name: neu })); await t.sync(); sag(`umbenannt ${neu}`) }
        } else if (was < 2) {
          const wahl = w(3) ? 'carry' : 'keep'
          team = !team; server.pools[USER] = team ? TRAINER : USER
          if (team) { x.speicher.setItem('kydon.team.carry', wahl); sag(`beitritt ${i} ${wahl}`) } else sag('austritt')
          await wechsel(x)
        } else if (was < 4 && p) {
          const id = `neu-${n}-${lfd++}`
          if (!p.health.consents.some((c) => !c.withdrawnAt)) tut(x, (h) => grantConsent(h, 'lab', now()), p.name)
          tut(x, (h) => ({ ...h, labs: [...h.labs, lab(id)] }), p.name); (name === 'Ada' ? da : ihre).add(id); sag(`${name} + ${id} auf ${i}`)
        } else if (was < 6 && p?.health.labs.length) {
          const id = p.health.labs[w(p.health.labs.length)].id
          tut(x, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }), p.name); (name === 'Ada' ? tot : ihreTot).add(id); geloescht++; sag(`${name} - ${id} auf ${i}`)
        } else if (was < 8) { sag(`gesund ${i}`); await x.syncHealth(key) } else { sag(`sync ${i}`); await x.sync() }
        await pause()
      }
      const ruhe = async () => { for (let r = 0; r < 3; r++) for (const x of G) { await wechsel(x); await ok(x) } }
      sag('ruhe'); await ruhe()
      const soll = [...da].filter((id) => !tot.has(id)).sort()
      for (const [i, x] of G.entries()) for (const [name, alle, weg2] of [['Ada', soll, tot], ['Trainerin', [...ihre].filter((id) => !ihreTot.has(id)).sort(), ihreTot]] as const) {
        const p = hat(x, name); if (!p) continue
        const ist = p.health.labs.map((l) => l.id).sort()
        if (ist.some((id) => weg2.has(id))) rot.push(`${n} ZURÜCK ${name} auf ${i}: ${ist} soll ${alle} | ${weg.join(', ')}`)
        else if (ist.some((id) => !alle.includes(id as never))) rot.push(`${n} FREMD ${name} auf ${i}: ${ist} soll ${alle} | ${weg.join(', ')}`)
        else if (alle.some((id) => !ist.includes(id) && !G.some((y) => gesichert(y, id)))) rot.push(`${n} FEHLT ${name} auf ${i}: ${ist} soll ${alle} | ${weg.join(', ')}`)
      }
      for (const id of soll) if (!(await aufServer(server, key, id))) { const wo = G.map((y) => gesichert(y, id)).find(Boolean); if (wo) { sicher[wo.replace(/[0-9a-f-]{36}/g, 'ID')] = (sicher[wo.replace(/[0-9a-f-]{36}/g, 'ID')] ?? 0) + 1; continue } rot.push(`${n} SERVER ohne ${id} | ${weg.join(', ')}`) }
      // Zum Schluss widerruft sie auf einem der Geräte, wo sie steht: Nichts bleibt.
      const x = [G[w(2)], ...G].find((y) => hat(y, 'Ada'))
      if (x && hat(x, 'Ada')!.health.consents.some((c) => !c.withdrawnAt)) {
        if (team) imTeamWiderrufen++
        await pause(); tut(x, (h) => withdrawConsent(h, 'lab', now()), hat(x, 'Ada')!.name); sag(`widerruf auf ${G.indexOf(x)}`); await ruhe()
        if (w(2)) { server.pools[USER] = USER; sag('heim'); await ruhe() }
        for (const id of da) if (await aufServer(server, key, id)) rot.push(`${n} WIDERRUF ohne Wirkung ${id} | ${weg.join(', ')}`)
        for (const [i, y] of G.entries()) if (hat(y, 'Ada')?.health.labs.length) rot.push(`${n} WIDERRUF kam zurück auf ${i} | ${weg.join(', ')}`)
      }
      geprueft++
    } catch (e) { rot.push(`${n} ABBRUCH ${String((e as Error).message).split('\n')[0].slice(0, 160)} | ${weg.join(', ')}`) }
  }
  console.log(`TZ geprüft ${geprueft}, gelöscht ${geloescht}, im Team widerrufen ${imTeamWiderrufen}, als Sicherung ${JSON.stringify(sicher)}, rot ${new Set(rot.map((r) => r.split(' ')[0])).size}`)
  for (const r of [...new Map(rot.map((r) => [r.split(' ')[0], r])).values()].slice(0, 14)) console.log('ROT', r)
  expect(rot).toEqual([])
})
