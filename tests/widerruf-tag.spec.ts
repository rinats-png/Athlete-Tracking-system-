import { expect, test } from '@playwright/test'
import { Geraet, KernServer } from './syncKern'
import { USER, filledStore } from './syncServer'

/**
 * Zwei Kennungen für einen Tag, und dazwischen ein Widerruf der Einwilligung. Gemessen an
 * `ac5393c4`: Ohne Widerruf wird der Abgleich fertig, mit Widerruf auf keinem Gerät je wieder.
 */
const DAY = '2026-12-05'
const NOW = `${DAY}T08:00:00.000Z`
const tag = (id: string, v: Record<string, unknown>) => ({ id, day: DAY, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: NOW, updatedAt: NOW, ...v })
const trage = (g: Geraet, id: string, v: Record<string, unknown>) => g.edit('athlete-1', (x) => ({ diary: [...x.diary, tag(id, v)] }) as never)

/** Beide legen denselben Tag an; `nurSchlaf`: Nach dem Widerruf bleibt von der Zeile des einen nichts Sichtbares (X1 am echten Stapel). */
async function derselbeTag(nurSchlaf: boolean, widerruf: boolean) {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, filledStore())
  await a.sync()
  const b = await Geraet.neu(server)
  await b.sync()
  trage(a, 'd-a', { steps: nurSchlaf ? null : 5000, sleepHours: 7 })
  trage(b, 'd-b', { weightKg: 71 })
  // Beide senden zugleich: B hat schon gelesen, als die Zeile von A ankommt.
  let einmal = true
  b.vor = async (method, url) => {
    if (method === 'GET' || !url.includes('push_series') || !einmal) return
    einmal = false
    await a.sync()
    // Und B wird danach nicht mehr fertig mit Lesen.
    b.plan = (_n, m) => (m === 'GET' ? 500 : undefined)
  }
  await b.sync()
  b.vor = b.plan = null
  if (widerruf) server.consentOf(USER, false)
  const abgleichen = async () => {
    for (let i = 0; i < 4; i++) for (const g of [a, b]) {
      await g.sync()
      for (const c of g.conflicts) await g.decide(c, 'mine')
    }
    return [(await a.sync()).ok, (await b.sync()).ok]
  }
  const fertig = await abgleichen()
  const zeilen = () => server.series.filter((r) => r.kind === 'diary' && r.day === DAY && !r.deleted_at).map((r) => r.payload as { weightKg: number | null; sleepHours: number | null; steps: number | null })
  const tage = (g: Geraet) => g.athlete('athlete-1')!.diary.filter((e) => e.day === DAY)
  return { server, a, b, fertig, abgleichen, zeilen, tage }
}
const LAGEN = [[false, false], [false, true], [true, false], [true, true]] as const
const name = (nurSchlaf: boolean, widerruf: boolean) => `derselbe Tag auf zwei Geräten${nurSchlaf ? ', auf dem einen nur Schlaf' : ''}${widerruf ? ', dazwischen wird die Einwilligung widerrufen' : ''}`

for (const [nurSchlaf, widerruf] of LAGEN) {
  test(`${name(nurSchlaf, widerruf)}: der Abgleich wird fertig`, async () => {
    const { server, a, b, fertig, zeilen, tage } = await derselbeTag(nurSchlaf, widerruf)
    expect(fertig).toEqual([true, true])
    if (widerruf) expect(JSON.stringify([server.documents, server.series]), 'nach dem Widerruf steht nichts Gesundheitsnahes mehr im Konto').not.toContain('"sleepHours":7')
    for (const g of [a, b]) {
      expect(tage(g)).toHaveLength(1)
      expect(tage(g)[0].weightKg).toBe(71)
    }
    expect(tage(a)[0].sleepHours, 'der Schlaf bleibt auf dem Gerät').toBe(7)
    expect(zeilen().filter((z) => z.weightKg === 71)).toHaveLength(1)
  })

  test(`${name(nurSchlaf, widerruf)}: im Konto steht eine Zeile für den Tag`, async () => {
    // Bekannter Rest: Die geräumte Zeile bleibt leer neben der anderen stehen. Sie zu löschen hiesse für ein Gerät, das den
    // Schlaf noch hat, er sei gelöscht. Zu sehen ist sie nirgends, verloren geht nichts.
    test.fail(nurSchlaf && widerruf)
    expect((await derselbeTag(nurSchlaf, widerruf)).zeilen()).toHaveLength(1)
  })
}

test('derselbe Tag, nur Schlaf, widerrufen, und später wieder eingewilligt: ein Tag, eine Zeile, der Schlaf ist wieder da', async () => {
  const { server, a, b, abgleichen, zeilen, tage } = await derselbeTag(true, true)
  server.consentOf(USER, true)
  expect(await abgleichen()).toEqual([true, true])
  for (const g of [a, b]) expect(tage(g).map((e) => [e.weightKg, e.sleepHours])).toEqual([[71, 7]])
  expect(zeilen().map((z) => [z.weightKg, z.sleepHours])).toEqual([[71, 7]])
})
