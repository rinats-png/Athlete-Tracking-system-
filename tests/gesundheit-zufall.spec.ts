import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent, withdrawConsent } from '../src/domain/health'
import { decryptJson, deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf, type Fehler } from './syncKern'

/**
 * Zufallsläufe der verschlüsselten Gesundheitsschicht: zwei bis vier Geräte legen
 * an, ändern und löschen Befunde, jedes mit eigener, falsch gehender Uhr. Dazwischen
 * Abgleiche, die abbrechen, deren Antwort verloren geht oder in die ein anderes
 * Gerät hineinschreibt. Danach muss gelten:
 *
 * - Jeder getippte Wert steht im Konto, liegt in einer Sicherung, oder jemand hat
 *   ihn abgelöst, der ihn vor sich hatte.
 * - Alle Geräte zeigen, was im Konto steht. «Ohne Rest abgeglichen» (`kept: 0`)
 *   meldet ein Gerät nie, solange bei ihm eine Sicherung liegt.
 * - Ändert nur ein Gerät, liegt nirgends eine Sicherung.
 * - Nach einem Widerruf steht nirgends mehr ein Wert, auch in keiner Sicherung.
 *
 * Wiederholen: `KYDON_SAAT=<n> KYDON_LAEUFE=1`. Die Saaten zählen nur für diese Datei.
 */
const ID = 'athlete-1'
const AT = '2026-12-01T08:00:00.000Z'
const SAAT = Number(process.env.KYDON_SAAT ?? 1)
const LAEUFE = Number(process.env.KYDON_LAEUFE ?? 60)
type Lage = 'alle' | 'eines' | 'widerruf'

function zufall(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

let key: HealthKeys
test.beforeAll(async () => {
  key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
})

const labs = (g: Geraet) => g.athlete(ID)?.health.labs ?? []
const werte = (g: Geraet) => new Map(labs(g).map((l) => [l.id, l.value as number]))
async function sicherungen(g: Geraet): Promise<number[]> {
  const all = await Promise.all(g.k.readUnsent().map((c) => g.k.unsentData(c.at)))
  return all.flatMap((d) => d?.athletes.flatMap((a) => a.health.labs.map((l) => l.value as number)) ?? [])
}
async function konto(server: KernServer): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  for (const row of server.health) {
    const { d } = (await decryptJson(key, String(row.payload))) as { d: { id?: string; marker?: string; value?: number } | null }
    if (d?.marker && !row.deleted_at) out.set(d.id!, d.value!)
  }
  return out
}

/** Eine Handlung: an welchem Eintrag, welcher Wert (`null`: gelöscht), und was dieses Gerät bis dahin gesehen hatte. */
interface Tat { id: string; wert: number | null; kannte: ReadonlySet<number> }

async function lauf(seed: number, lage: Lage): Promise<string[]> {
  const rnd = zufall(seed)
  const pick = <T,>(list: T[]): T => list[Math.floor(rnd() * list.length)]
  const problems: string[] = []
  const server = new KernServer()
  const ada = person(ID, 'Ada')
  const devices = [await Geraet.neu(server, storeOf({ ...ada, health: grantConsent(ada.health, 'lab', AT) }))]
  const n = lage === 'eines' ? 2 : 2 + Math.floor(rnd() * 3)
  while (devices.length < n) devices.push(await Geraet.neu(server, storeOf(person(ID, 'Ada'))))
  for (const g of [...devices, ...devices]) expect((await g.syncHealth(key)).ok).toBe(true)

  // Jede Uhr geht anders, bis zu zwei Tage vor oder nach.
  const uhr = devices.map(() => Math.round((rnd() - 0.5) * 4 * 86_400_000))
  const gesehen = devices.map(() => new Set<number>())
  const buch: Tat[] = []
  let next = 100
  let widerrufen = false
  const schaut = async (i: number) => {
    for (const v of [...werte(devices[i]).values(), ...(await sicherungen(devices[i]))]) gesehen[i].add(v)
  }
  const change = (g: Geraet, fn: (h: StoredAthlete['health'], at: string) => StoredAthlete['health'], shift = 0) => {
    const at = new Date(Date.now() + shift).toISOString()
    g.edit(ID, (a) => ({ health: changeHealth(a.health, (h) => fn(h, at), at) }))
  }
  const tippe = async (i: number) => {
    const g = devices[i]
    if (g.athlete(ID)!.health.consents.length === 0) return
    await schaut(i)
    const kannte = new Set(gesehen[i])
    const known = labs(g).map((l) => l.id)
    // Eine Kennung vergibt genau ein Gerät, wie in der App: höchstens vier Einträge, damit sie sich oft treffen.
    const id = known.length > 0 && (known.length >= 4 || rnd() < 0.8) ? pick(known) : `l${next}`
    if (known.includes(id) && rnd() < 0.25) {
      change(g, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }), uhr[i])
      buch.push({ id, wert: null, kannte })
      return
    }
    const wert = next++
    change(g, (h, at) => {
      const neu = { id, day: '2026-12-01', marker: 'ferritin', value: wert, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: h.labs.find((l) => l.id === id)?.createdAt ?? at, updatedAt: at } as StoredLabEntry
      return { ...h, labs: h.labs.some((l) => l.id === id) ? h.labs.map((l) => (l.id === id ? { ...neu, grant: l.grant } : l)) : [...h.labs, neu] }
    }, uhr[i])
    if (!werte(g).has(id)) return
    buch.push({ id, wert, kannte })
    await schaut(i)
  }
  const gleiche = async (i: number) => {
    const g = devices[i]
    const art = rnd()
    const at = Math.floor(rnd() * 14)
    g.n = 0
    if (art < 0.25) g.plan = (k) => (k === at ? pick<Fehler>(['offline', 'lost', 500]) : undefined)
    else if (art < 0.5) {
      // Mitten in diesem Lauf arbeitet und schreibt jemand anderes.
      const other = lage === 'eines' ? i : Math.floor(rnd() * devices.length)
      let once = true
      let k = 0
      g.vor = async () => {
        if (!once || k++ < at) return
        once = false
        if (lage !== 'eines' || other === 0) await tippe(other)
        if (other !== i) await devices[other].syncHealth(key)
      }
    }
    const report = await g.syncHealth(key)
    g.plan = g.vor = null
    await schaut(i)
    if (report.kept !== g.k.readUnsent().length) problems.push(`Gerät ${i} meldet ${report.kept} Sicherungen, es sind ${g.k.readUnsent().length}`)
    if (rnd() < 0.15) devices[i] = await g.neuGeladen()
  }

  for (let step = 0; step < 24; step++) {
    const i = lage === 'eines' && rnd() < 0.7 ? 0 : Math.floor(rnd() * devices.length)
    if (lage === 'widerruf' && !widerrufen && step === 14) {
      const at = Math.floor(rnd() * devices.length)
      change(devices[at], (h, now) => withdrawConsent(h, 'lab', now))
      widerrufen = true
    } else if (rnd() < 0.5) {
      if (lage !== 'eines' || i === 0) await tippe(i)
    } else await gleiche(i)
  }

  // Ruhe: alle gleichen ab, bis nichts mehr zu tun ist.
  for (let round = 0; round < 4; round++)
    for (const [i, g] of devices.entries()) {
      const report = await g.syncHealth(key)
      if (!report.ok) problems.push(`Runde ${round}, Gerät ${i}: ${report.reason}`)
      if (round === 3 && report.pushed + report.pulled > 0) problems.push(`Gerät ${i} kommt nicht zur Ruhe`)
    }
  const dort = await konto(server)
  for (const [i, g] of devices.entries()) {
    const hier = werte(g)
    if (JSON.stringify([...hier].sort()) !== JSON.stringify([...dort].sort())) problems.push(`Gerät ${i} zeigt ${JSON.stringify([...hier])}, im Konto ${JSON.stringify([...dort])}`)
  }
  const kopien = (await Promise.all(devices.map(sicherungen))).flat()
  if (lage === 'widerruf') {
    if (dort.size > 0) problems.push(`nach dem Widerruf im Konto: ${JSON.stringify([...dort])}`)
    for (const [i, g] of devices.entries()) if (JSON.stringify([...g.ablage.values()]).includes('ferritin') || g.k.readUnsent().length > 0) problems.push(`nach dem Widerruf in einer Sicherung auf Gerät ${i}`)
    return problems
  }
  if (lage === 'eines' && kopien.length > 0) problems.push(`nur ein Gerät tippte, gesichert ist ${kopien.join()}`)
  for (const [k, tat] of buch.entries()) {
    if (tat.wert == null || dort.get(tat.id) === tat.wert || kopien.includes(tat.wert)) continue
    if (buch.slice(k + 1).some((later) => later.id === tat.id && later.kannte.has(tat.wert!))) continue
    problems.push(`${tat.id}: ${tat.wert} ist still verloren, im Konto ${dort.get(tat.id) ?? 'nichts'}`)
  }
  return problems
}

for (const lage of ['alle', 'eines', 'widerruf'] as const) {
  test(`Gesundheit, Zufallsläufe, ${{ alle: 'alle Geräte ändern', eines: 'nur ein Gerät ändert', widerruf: 'jemand widerruft' }[lage]}`, async () => {
    test.setTimeout(60_000 + LAEUFE * 20_000)
    const found: string[] = []
    for (let i = 0; i < LAEUFE; i++) {
      const seed = SAAT + i
      found.push(...(await lauf(seed, lage)).map((p) => `Saat ${seed}: ${p}`))
    }
    expect(found).toEqual([])
  })
}

/** Einmal rot, dann behoben: nach einem abgebrochenen Lauf wusste das Gerät nicht mehr, was es geschickt oder geholt hatte (H1, H1b). */
for (const seed of [700016, 700019]) test(`Gesundheit, Startwert ${seed}`, async () => {
  expect(await lauf(seed, 'alle')).toEqual([])
})
