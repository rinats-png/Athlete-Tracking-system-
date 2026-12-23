import { expect, test } from '@playwright/test'
import { Geraet, KernServer } from './syncKern'
import { filledStore } from './syncServer'

/**
 * Trägt der INHALT als Beleg für «das kannte ich»? Er trägt nicht, wenn jemand zu
 * einem alten Wert zurückkehrt: Gerät A sendet, die Antwort geht verloren. B sieht
 * das Gesendete und stellt bewusst den vorigen Stand wieder her. Für A sieht das
 * aus, als wäre nie etwas angekommen.
 */
const DAY = '2026-12-05'
const NOW = `${DAY}T08:00:00.000Z`
type Any = Record<string, unknown>
const tag = (v: Any) => ({ id: 'd-1', day: DAY, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: NOW, updatedAt: NOW, ...v })
const setTag = (g: Geraet, v: Any) => g.edit('athlete-1', (x) => ({ diary: [...x.diary.filter((e) => e.day !== DAY), tag(v)] }) as never)
const setProfil = (g: Geraet, v: Any) => g.edit('athlete-1', (x) => ({ profile: { ...x.profile, ...v } }) as never)

const ARTEN = {
  Tagebuch: { setze: (g: Geraet, w: number | null) => setTag(g, { steps: w, sleepQuality: 3 }), lies: (g: Geraet) => g.athlete('athlete-1')!.diary.find((e) => e.day === DAY)?.steps ?? null, werte: [5000, 6000] },
  Profil: { setze: (g: Geraet, w: number | null) => setProfil(g, { heightCm: w }), lies: (g: Geraet) => (g.athlete('athlete-1')!.profile as unknown as Any).heightCm ?? null, werte: [180, 181] },
} as const

for (const [art, { setze, lies, werte: [alt, neu] }] of Object.entries(ARTEN)) {
  for (const [was, vorher, gesendet] of [['geändert', alt, neu], ['neu eingetragen', null, neu], ['geleert', alt, null]] as const) {
    for (const antwort of ['kommt an', 'geht verloren'] as const) {
      test(`${art}: A hat ${was}, die Antwort ${antwort}, B stellt den alten Stand bewusst wieder her: das wird nicht still überschrieben`, async () => {
        test.fail(antwort === 'geht verloren', 'Offen: Wieder der alte Stand gilt als «nie angekommen».')
        const server = new KernServer()
        const a = await Geraet.neu(server, filledStore())
        setze(a, vorher)
        await a.sync()
        await a.sync()
        const b = await Geraet.neu(server)
        await b.sync()
        expect(lies(b)).toBe(vorher)

        setze(a, gesendet)
        if (antwort === 'geht verloren') a.plan = (_n, method) => (method === 'GET' ? undefined : 'lost')
        await a.sync()
        a.plan = null

        await b.sync()
        expect(lies(b), 'das Gesendete ist angekommen, B sieht es').toBe(gesendet)
        setze(b, vorher)
        expect(await b.sync()).toMatchObject({ ok: true, conflicts: [] })

        await a.sync()
        const gefragt = a.conflicts.length > 0
        await b.sync()
        expect(gefragt || lies(b) === vorher, `ohne Frage steht bei B wieder ${String(lies(b))}`).toBe(true)
      })
    }
  }
}
