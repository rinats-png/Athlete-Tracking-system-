import { expect, test } from '@playwright/test'
import { Geraet, KernServer } from './syncKern'
import { USER, filledStore } from './syncServer'
import { emptyAthlete, parseAthlete } from '../src/lib/store/schema'

/**
 * Früher bekannte Reste von Stufe 1 (docs/sync/RESTE-STUFE1.md, «Gelöst»): Zwei Geräte legen denselben Tag an, bevor sie
 * voneinander wissen, und dazu kommt eine verlorene Antwort oder ein Abbruch. Jeder Fall ist die kürzeste gefundene
 * Abfolge aus `sync-zufall`. Gegen den nachgebauten Server: keine Abnahme.
 */
const DAY = '2026-12-05'
const NOW = `${DAY}T08:00:00.000Z`
const tag = (id: string, weightKg: number) => ({ id, day: DAY, weightKg, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: NOW, updatedAt: NOW })
type Wahl = 'mine' | 'theirs'

class Lage {
  readonly gefragt = new Set<number>()
  private constructor(readonly server: KernServer, readonly g: [Geraet, Geraet]) {}
  /** Zwei Geräte eines Kontos auf demselben Stand; danach trägt jedes ohne Netz denselben Tag ein. */
  static async neu(a: number, b: number): Promise<Lage> {
    const server = new KernServer()
    server.consentOf(USER, true)
    const erstes = await Geraet.neu(server, filledStore())
    await erstes.sync()
    const zweites = await Geraet.neu(server)
    await zweites.sync()
    const lage = new Lage(server, [erstes, zweites])
    for (const [i, kg] of [[0, a], [1, b]] as const) lage.g[i].edit('athlete-1', (x) => ({ diary: [...x.diary, tag(`d-${i}`, kg)] }) as never)
    return lage
  }
  /** `i` hat gelesen und will schreiben; genau dann gleicht das andere Gerät vollständig ab. */
  async zugleich(i: 0 | 1) {
    let einmal = true
    this.g[i].vor = async (method, url) => {
      if (method === 'GET' || !url.includes('push_series') || !einmal) return
      einmal = false
      await this.g[1 - i].sync()
    }
    await this.g[i].sync()
    this.g[i].vor = null
    expect(einmal, 'der Augenblick wurde getroffen').toBe(false)
  }
  /** Das nächste Schreiben kommt an, die Antwort nicht: Netz weg (`lost`) oder App geschlossen (`stopAfter`). */
  async ohneAntwort(i: 0 | 1, wie: 'lost' | 'stopAfter') {
    let einmal = true
    this.g[i].plan = (_n, _method, url) => (url.includes('push_series') && einmal ? ((einmal = false), wie) : undefined)
    const lauf = this.g[i].sync()
    if (wie === 'lost') await lauf
    else await expect.poll(() => einmal).toBe(false).then(() => new Promise((r) => setTimeout(r, 20)))
    this.g[i].plan = null
    expect(einmal, 'die Anfrage kam vor').toBe(false)
    if (wie === 'stopAfter') this.g[i] = await this.g[i].neuGeladen()
  }
  /** Beide gleichen ab, bis Ruhe ist; jede Frage wird mit `wahl` beantwortet. */
  async bisRuhe(wahl: Wahl) {
    for (let runde = 0; runde < 8; runde++)
      for (const g of this.g) {
        await g.sync()
        for (const c of g.conflicts) {
          for (const kg of [this.kg(g), (c.theirs as { weightKg?: number | null } | undefined)?.weightKg]) if (typeof kg === 'number') this.gefragt.add(kg)
          await g.decide(c, wahl)
        }
      }
    expect(this.g.map((g) => g.conflicts.length), 'keine Frage offen').toEqual([0, 0])
  }
  kg = (g: Geraet) => g.athlete('athlete-1')!.diary.find((e) => e.day === DAY)?.weightKg ?? null
  get konto() {
    return this.server.series.filter((r) => r.kind === 'diary' && !r.deleted_at && (r.payload as { day: string }).day === DAY).map((r) => (r.payload as { weightKg: number | null }).weightKg)
  }
  /** Was niemand mehr sieht und niemandem in einer Frage gezeigt wurde. */
  still(...getippt: number[]) {
    const da = new Set([...this.konto, ...this.g.map(this.kg), ...this.gefragt])
    return getippt.filter((kg) => !da.has(kg))
  }
}

for (const wahl of ['mine', 'theirs'] as const) {
  test(`derselbe Tag zugleich, danach geht eine Antwort verloren (${wahl === 'mine' ? 'hier' : 'dort'}): kein Wert verschwindet still`, async () => {
    const lage = await Lage.neu(71, 72)
    await lage.zugleich(0)
    await lage.ohneAntwort(1, 'lost')
    await lage.bisRuhe(wahl)
    expect(lage.still(71, 72), `Konto ${JSON.stringify(lage.konto)}, Geräte ${JSON.stringify(lage.g.map(lage.kg))}, gefragt ${[...lage.gefragt]}`).toEqual([])
    expect(lage.konto.filter((kg) => kg != null), 'niemand hat gelöscht: ein Wert steht im Konto').toHaveLength(1)
  })

  test(`derselbe Tag zugleich, danach schliesst jemand die App vor der Antwort (${wahl === 'mine' ? 'hier' : 'dort'}): kein Wert verschwindet still`, async () => {
    const lage = await Lage.neu(72, 71)
    await lage.zugleich(1)
    await lage.ohneAntwort(1, 'stopAfter')
    await lage.bisRuhe(wahl)
    expect(lage.still(71, 72), `Konto ${JSON.stringify(lage.konto)}, Geräte ${JSON.stringify(lage.g.map(lage.kg))}, gefragt ${[...lage.gefragt]}`).toEqual([])
    expect(lage.konto.filter((kg) => kg != null), 'niemand hat gelöscht: ein Wert steht im Konto').toHaveLength(1)
  })
}

for (const erstes of [0, 1] as const)
  test(`derselbe Tag zugleich, Antwort «hier», während das andere Gerät keine Antwort bekam (${erstes === 0 ? 'A' : 'B'} zuerst): die Antwort bleibt stehen`, async () => {
    const lage = await Lage.neu(71, 72)
    await lage.zugleich(erstes)
    // B sendet, genau dann gleicht A ganz ab, und B erfährt nicht, dass sein Schreiben ankam.
    lage.g[1].plan = (_n, _method, url) => (url.includes('push_series') ? 'lost' : undefined)
    await lage.zugleich(1)
    lage.g[1].plan = null
    const [frage] = lage.g[0].conflicts
    expect(lage.kg(lage.g[0]), 'A sieht seinen Wert').toBe(71)
    expect((frage.theirs as { weightKg?: number }).weightKg, 'und den anderen in der Frage').toBe(72)
    lage.gefragt.add(72)
    await lage.g[0].decide(frage, 'mine')
    for (let runde = 0; runde < 3; runde++) for (const g of lage.g) await g.sync()
    expect(lage.konto, 'die Antwort steht im Konto').toEqual([71])
    expect(lage.kg(lage.g[0]), 'und auf dem Gerät, das geantwortet hat').toBe(71)
    await lage.bisRuhe('mine')
    expect(lage.still(71, 72)).toEqual([])
    expect(lage.konto.filter((kg) => kg != null)).toHaveLength(1)
  })

test('Gegenprobe: derselbe Tag zugleich, ohne Störung: beide Werte kommen in die Frage', async () => {
  const lage = await Lage.neu(71, 72)
  await lage.zugleich(0)
  await lage.bisRuhe('mine')
  expect(lage.still(71, 72)).toEqual([])
  expect(lage.konto.filter((kg) => kg != null)).toHaveLength(1)
})

/**
 * Gelöst (Startwert 970043, docs/sync/AUFTRAG-KOERPERWERTE.md): Das Konto geht von einem Wert über einen anderen oder über
 * leer zurück auf denselben, während ein drittes Gerät ihn ohne Netz ändert. Nur nach dem Wert verglichen sieht das aus wie
 * «dort nichts geändert», und das neu Eingetragene ging ohne Frage verloren. Im Tagebuch sagen es die Listen, sonst die
 * Kennung des letzten Eintrags (`domain/entryStamps.ts`).
 */
type Person = NonNullable<ReturnType<Geraet['athlete']>>
interface Art { alt: unknown; neu: unknown; weg: unknown; setze: (x: Person, w: unknown) => object; liest: (x: Person) => unknown }
const wert = (w: unknown) => ({ id: 'b', measuredOn: DAY, bodyWeightKg: 70, bodyFatPercent: w, restingHr: null, createdAt: NOW })
const block = (name: string, erledigt: unknown) => ({ ...parseBlock(), name, completions: erledigt === null ? [] : [{ sessionId: 's1', day: DAY, durationMin: erledigt, rpe: 5 }] })
const parseBlock = () => ({ id: 'p1', family: null, phase: 'GPP', startDay: DAY, weeks: 4, sessions: [], createdAt: NOW, updatedAt: NOW })
const gelesen = (x: object) => parseAthlete({ ...emptyAthlete(), ...x })!
const ARTEN: Record<string, Art> = {
  'Tagebuch': { alt: 70, neu: 75, weg: null, setze: (_, w) => ({ diary: [{ ...tag('d', 0), weightKg: w, sleepHours: 7 }] }), liest: (x) => x.diary[0]?.weightKg },
  'Körperfett': { alt: 14, neu: 15, weg: null, setze: (_, w) => ({ biometrics: [wert(w)] }), liest: (x) => x.biometrics.find((y) => y.measuredOn === DAY)?.bodyFatPercent },
  'ganzer Körperwert': { alt: 70, neu: 71, weg: undefined, setze: (_, w) => ({ biometrics: w === undefined ? [] : [{ ...wert(14), bodyWeightKg: w }] }), liest: (x) => x.biometrics.find((y) => y.measuredOn === DAY)?.bodyWeightKg },
  'Profil': { alt: 180, neu: 181, weg: null, setze: (x, w) => ({ profile: { ...x.profile, heightCm: w } }), liest: (x) => x.profile.heightCm },
  'Notiz am Athleten': { alt: 'alt', neu: 'neu', weg: '', setze: (_, w) => ({ notes: w }), liest: (x) => x.notes },
  'Einstellung am Athleten': { alt: 1.7, neu: 1.8, weg: 1.55, setze: (_, w) => ({ nutrition: { pal: w } }), liest: (x) => x.nutrition.pal },
  'Erledigung im Plan': { alt: 45, neu: 60, weg: null, setze: (_, w) => ({ trainingBlocks: gelesen({ trainingBlocks: [block('Plan', w)] }).trainingBlocks }), liest: (x) => x.trainingBlocks[0]?.completions[0]?.durationMin ?? null },
  'Plan selbst': { alt: 'alt', neu: 'neu', weg: 'anders', setze: (_, w) => ({ trainingBlocks: gelesen({ trainingBlocks: [block(String(w), null)] }).trainingBlocks }), liest: (x) => x.trainingBlocks[0]?.name },
}
for (const [name, art] of Object.entries(ARTEN))
  for (const dritter of ['ein anderes Gerät', 'dasselbe Gerät'] as const)
    test(`Wert weg und gleich wieder eingetragen (${dritter}), daneben geändert (${name}): es wird gefragt`, async () => {
      const server = new KernServer()
      server.consentOf(USER, true)
      const setze = (g: Geraet, w: unknown) => g.edit('athlete-1', (x) => art.setze(x as Person, w) as never)
      const liest = (g: Geraet) => art.liest(g.athlete('athlete-1')!)
      const a = await Geraet.neu(server, filledStore())
      setze(a, art.alt)
      await a.sync()
      const [b, c] = [await Geraet.neu(server), await Geraet.neu(server)]
      for (const g of [b, c]) await g.sync()
      expect([liest(b), liest(c)]).toEqual([art.alt, art.alt])
      setze(c, art.neu)
      setze(a, art.weg)
      await a.sync()
      const zurueck = dritter === 'dasselbe Gerät' ? a : b
      await zurueck.sync()
      expect(liest(zurueck)).toEqual(art.weg)
      setze(zurueck, art.alt)
      await zurueck.sync()
      for (const g of [c, b, a, c]) await g.sync()
      expect([a, b, c].some((g) => g.conflicts.length > 0), `im Konto steht ${String(liest(a))}`).toBe(true)
      expect([liest(b), liest(c)], 'bis zur Antwort behält jede Seite ihren Wert').toEqual([art.alt, art.neu])
      // Im Tagebuch gelten beide Einträge zugleich. A hatte geleert und holt sie in einem Zug, also hat es
      // keinen eigenen Wert zu behalten: Welcher dasteht, entscheiden die Kennungen, der andere steht in der Frage.
      if (name === 'Tagebuch' && zurueck !== a) {
        const andere = a.conflicts.map((k) => (k.theirs as { weightKg?: number } | null)?.weightKg)
        expect([liest(a), ...andere].sort(), 'A fragt mit beiden Werten').toEqual([art.alt, art.neu])
      } else expect(liest(a), 'bis zur Antwort behält auch A den Wert').toEqual(art.alt)
      for (const f of c.conflicts) await c.decide(f, 'mine')
      for (const g of [c, b, a, c]) await g.sync()
      expect([a, b, c].map(liest), 'die Antwort gilt überall').toEqual([art.neu, art.neu, art.neu])
      expect([a, b, c].flatMap((g) => g.conflicts)).toEqual([])
    })
