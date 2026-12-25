import { expect, test } from '@playwright/test'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER } from './syncServer'

/**
 * Fremdprüfung Tagesregel (`cloud/p0-a2-einbau` 36aaefb6): Platz im Gerätespeicher. Der Browser gibt einer Seite rund 5,2 Millionen Zeichen.
 * Zwölf Personen mit einem Jahr voll geführtem Tagebuch (acht Felder, eine Einheit am Tag) müssen weiter abgleichen können wie vor dem Einbau.
 */
const AT = '2026-12-01T10:00:00.000Z'
const tage = () => Array.from({ length: 365 }, (_, i) => ({ id: crypto.randomUUID(), day: new Date(Date.UTC(2025, 11, 1 + i)).toISOString().slice(0, 10), weightKg: 80 + (i % 7) / 10, sleepHours: 7.25, sleepQuality: 3, energy: 4, stress: 2, soreness: 1, steps: 9000 + i, adherence: 4, sessions: [{ id: crypto.randomUUID(), kind: 'strength', durationMin: 60, rpe: 7, note: '' }], note: '', createdAt: AT, updatedAt: AT }))
for (const n of [6, 12])
  test(`TB ${n} Personen, ein Jahr Tagebuch: der Abgleich gelingt`, async () => {
    test.setTimeout(120_000)
    const server = new KernServer()
    server.consentOf(USER, true)
    const [erste, ...rest] = Array.from({ length: n }, (_, p) => person(p ? `a-${p}` : 'athlete-1', `P${p}`, { diary: tage() as never }))
    const g = await Geraet.neu(server, storeOf(erste, ...rest))
    g.speicher.max = 5_200_000
    const vor = g.speicher.used
    const bericht = await g.sync()
    console.log(`TB ${n}: ${vor} -> ${g.speicher.used} Zeichen, ${bericht.reason ?? 'gelungen'}, im Konto ${server.live('diary').length} Tage`)
    expect([bericht.ok, server.live('diary').length]).toEqual([true, n * 365])
  })
