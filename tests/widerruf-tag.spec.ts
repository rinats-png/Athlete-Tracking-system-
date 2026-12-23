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

for (const widerruf of [false, true]) {
  test(`derselbe Tag auf zwei Geräten${widerruf ? ', dazwischen wird die Einwilligung widerrufen' : ''}: der Abgleich wird fertig`, async () => {
    const server = new KernServer()
    server.consentOf(USER, true)
    const a = await Geraet.neu(server, filledStore())
    await a.sync()
    const b = await Geraet.neu(server)
    await b.sync()
    trage(a, 'd-a', { steps: 5000, sleepHours: 7 })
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
    for (let i = 0; i < 4; i++) for (const g of [a, b]) {
      await g.sync()
      for (const c of g.conflicts) await g.decide(c, 'mine')
    }
    const reports = [await a.sync(), await b.sync()]
    const oben = JSON.stringify([server.documents, server.series])
    expect(reports.map((r) => r.ok)).toEqual([true, true])
    if (widerruf) expect(oben, 'nach dem Widerruf steht nichts Gesundheitsnahes mehr im Konto').not.toContain('"sleepHours":7')
    for (const g of [a, b]) expect(g.athlete('athlete-1')!.diary.filter((e) => e.day === DAY)).toHaveLength(1)
  })
}
