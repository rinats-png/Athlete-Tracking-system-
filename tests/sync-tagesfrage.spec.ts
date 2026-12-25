import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, filledStore } from './syncServer'

/**
 * Ein Tag unter zwei Kennungen: Zwei Geräte haben ihn zur selben Zeit begonnen, das
 * Konto führt ihn doppelt, und ein Gerät legt ihn zusammen. WÄHRENDDESSEN löscht das
 * andere den Tag oder leert ein Feld darin. Gefunden vom Zufallslauf (Saaten 51052 und
 * 51277): Das Gelöschte kam unter der anderen Kennung still zurück.
 *
 * Jeder Fall geht jede Lücke durch, vor der ersten bis nach der letzten Anfrage, und
 * jeden Abbruch. Danach gilt:
 *   - Gelöschtes steht nirgends wieder, ohne dass gefragt wird.
 *   - Was der Löschende nicht kannte, steht im Konto oder in einer Frage.
 *
 * Ohne Browser, gegen eine NACHBILDUNG des Servers. Nur synthetische Daten.
 */

const NOW = '2026-12-20T10:00:00.000Z'
const DAY = '2026-12-05'
type Tag = StoredAthlete['diary'][number]
const tag = (id: string, felder: Partial<Tag>): Tag => ({ id, day: DAY, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: NOW, updatedAt: NOW, ...felder })
const WERTE = { weightKg: 80, steps: 9000 } as const
type Feld = keyof typeof WERTE

/** Beide Kennungen stehen im Konto; `hier` hat das Gewicht begonnen, `dort` die Schritte. `kennung`: welche die kleinere ist. */
async function doppelt(kennung: 'hier kleiner' | 'dort kleiner') {
  const [eigen, andere] = kennung === 'hier kleiner' ? ['d1', 'd2'] : ['d2', 'd1']
  const server = new KernServer()
  server.consentOf(USER, true)
  const hier = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich'), person('u-anna', 'Anna')))
  await hier.sync()
  const dort = await Geraet.neu(server)
  await dort.sync()
  hier.edit('athlete-1', () => ({ diary: [tag(eigen, { weightKg: WERTE.weightKg })] }))
  dort.edit('athlete-1', () => ({ diary: [tag(andere, { steps: WERTE.steps })] }))
  let einmal = true
  dort.vor = async (method, url) => {
    if (!einmal || method === 'GET' || !url.includes('push_series')) return
    einmal = false
    await hier.sync()
  }
  await dort.sync()
  dort.vor = null
  expect(server.series.filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => r.entry_id).sort()).toEqual(['d1', 'd2'])
  return { server, hier, dort }
}

const eintraege = (d: Geraet) => d.athlete('athlete-1')?.diary ?? []
/** Was `d` von dem Tag gerade zeigt. */
const zeigt = (d: Geraet, feld: Feld) => eintraege(d).some((e) => e[feld] === WERTE[feld])
const imKonto = (server: KernServer, feld: Feld) => server.series.some((r) => r.kind === 'diary' && !r.deleted_at && (r.payload as Tag)[feld] === WERTE[feld])

const TATEN = {
  'löscht den Tag': (d: Geraet) => d.edit('athlete-1', () => ({ diary: [] })),
  'leert, was es sieht': (d: Geraet) => d.edit('athlete-1', (a) => ({ diary: a.diary.map((e) => ({ ...e, weightKg: null, steps: null, updatedAt: '2026-12-20T11:00:00.000Z' })) })),
} as const

/** Beide gleichen ab, bis Ruhe ist, und dann wird nachgesehen. */
async function pruefe(server: KernServer, geraete: Geraet[], weg: Feld[], was: string): Promise<string[]> {
  for (let i = 0; i < 4; i++) for (const d of geraete) await d.sync()
  const fragt = geraete.some((d) => d.conflicts.some((c) => c.area === 'diary'))
  const funde: string[] = []
  for (const feld of Object.keys(WERTE) as Feld[]) {
    const da = imKonto(server, feld) || geraete.some((d) => zeigt(d, feld))
    if (weg.includes(feld) && da && !fragt) funde.push(`${was}: ${feld} gelöscht und still zurück`)
    if (!weg.includes(feld) && !da && !fragt) funde.push(`${was}: ${feld} still verloren, der Löschende kannte es nicht`)
  }
  if (!fragt) {
    const stand = geraete.map((d) => JSON.stringify(eintraege(d).map(({ id, weightKg, steps }) => ({ id, weightKg, steps }))))
    if (new Set(stand).size > 1) funde.push(`${was}: die Geräte zeigen Verschiedenes, ohne Frage: ${stand.join(' | ')}`)
  }
  return funde
}

for (const kennung of ['hier kleiner', 'dort kleiner'] as const) {
  for (const [tat, tue] of Object.entries(TATEN)) {
    for (const wer of ['hier', 'dort'] as const) {
      const titel = `${kennung}: das Gerät ${wer} ${tat}`

      test(`${titel}, während das andere zusammenlegt`, async () => {
        const funde: string[] = []
        for (let luecke = 0, n = 1; luecke <= n; luecke++) {
          const { server, hier, dort } = await doppelt(kennung)
          const [loescht, legt] = wer === 'hier' ? [hier, dort] : [dort, hier]
          let weg: Feld[] = []
          const dazwischen = async () => {
            weg = (Object.keys(WERTE) as Feld[]).filter((f) => zeigt(loescht, f))
            tue(loescht)
            await loescht.sync()
          }
          n = 0
          legt.vor = async () => {
            if (n++ === luecke) await dazwischen()
          }
          await legt.sync()
          legt.vor = null
          if (n <= luecke) await dazwischen()
          funde.push(...(await pruefe(server, [legt, loescht], weg, `Lücke ${luecke}`)))
        }
        expect(funde).toEqual([])
      })

      for (const abbruch of ['offline', 'lost'] as const) {
        test(`${titel}, nachdem das Zusammenlegen abbrach (${abbruch === 'lost' ? 'geschrieben, Antwort verloren' : 'nicht gesendet'})`, async () => {
          const funde: string[] = []
          for (let stelle = 0, n = 1; stelle < n; stelle++) {
            const { server, hier, dort } = await doppelt(kennung)
            const [loescht, legt] = wer === 'hier' ? [hier, dort] : [dort, hier]
            n = 0
            legt.plan = () => (n++ >= stelle ? (n === stelle + 1 ? abbruch : 'offline') : undefined)
            await legt.sync()
            legt.plan = null
            const weg = (Object.keys(WERTE) as Feld[]).filter((f) => zeigt(loescht, f))
            tue(loescht)
            await loescht.sync()
            funde.push(...(await pruefe(server, [legt, loescht], weg, `Abbruch bei ${stelle}`)))
          }
          expect(funde).toEqual([])
        })
      }
    }
  }
}

for (const kennung of ['hier kleiner', 'dort kleiner'] as const) {
  for (const [wann, tue] of Object.entries({
    'danach widerrufen': (server: KernServer) => server.consentOf(USER, false),
    'danach widerrufen und neu eingewilligt': (server: KernServer) => (server.consentOf(USER, false), server.consentOf(USER, true)),
  })) {
    test(`${kennung}: ein Tag unter zwei Kennungen, ${wann}: jedes Gerät wird fertig`, async () => {
      const { server, hier, dort } = await doppelt(kennung)
      tue(server)
      for (let i = 0; i < 3; i++) for (const d of [hier, dort]) await d.sync()
      for (const d of [hier, dort]) {
        expect(await d.sync(), 'sonst versucht er es alle 15 s von neuem, für immer').toMatchObject({ ok: true })
        expect(eintraege(d).map(({ id, weightKg, steps }) => ({ id, weightKg, steps }))).toEqual([{ id: 'd1', ...WERTE }])
      }
      expect(server.series.filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => r.entry_id)).toEqual(['d1'])
    })
  }
}

for (const kennung of ['hier kleiner', 'dort kleiner'] as const) {
  test(`${kennung}: was die ruhende Einwilligung verbarg, geht beim Zusammenlegen nicht verloren`, async () => {
    const [eigen, andere] = kennung === 'hier kleiner' ? ['d1', 'd2'] : ['d2', 'd1']
    const server = new KernServer()
    server.consentOf(USER, true)
    const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { diary: [tag(eigen, { weightKg: 80, energy: 3 })] }), person('u-anna', 'Anna')))
    await a.sync()
    const version = server.consent[0].version
    server.consent[0].version = 'neuer-wortlaut'
    const b = await Geraet.neu(server)
    await b.sync()
    expect(eintraege(b).map((e) => [e.weightKg, e.energy]), 'der neue Wortlaut ist nicht bestätigt: die Energie bleibt verborgen').toEqual([[80, null]])
    // Bestätigt, und zugleich legt ein drittes Gerät denselben Tag an: Bs Zeile hat die gleiche Revision, aber mehr Inhalt.
    server.consent[0].version = version
    server.series.push({ ...structuredClone(server.series.find((r) => r.entry_id === eigen)!), entry_id: andere, payload: tag(andere, { steps: 9000 }), revision: ++server.revision, device_id: 'drittes' } as never)
    for (const d of [b, a, b]) await d.sync()
    for (const d of [a, b]) expect(eintraege(d).map((e) => [e.weightKg, e.energy, e.steps])).toEqual([[80, 3, 9000]])
  })
}

for (const { was, liste } of [
  { was: 'ein Tag', liste: 'diary' },
  { was: 'eine Einheit', liste: 'workouts' },
  { was: 'ein Messergebnis', liste: 'results' },
] as const) {
  for (const abbruch of ['nichts', 'lost', 'offline'] as const) {
    test(`${was} gelöscht (${abbruch === 'lost' ? 'gesendet, Antwort verloren' : abbruch === 'offline' ? 'nicht gesendet' : 'gesendet'}), dann rückgängig gemacht: es steht wieder überall, ohne Frage`, async () => {
      const bestand = filledStore().athletes[0]
      const server = new KernServer()
      server.consentOf(USER, true)
      const hier = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', { results: bestand.results, workouts: bestand.workouts, diary: [tag('d1', { weightKg: 80 })] }), person('u-anna', 'Anna')))
      await hier.sync()
      const dort = await Geraet.neu(server)
      await dort.sync()
      const vorher = hier.athlete('athlete-1')![liste]
      expect(vorher.length).toBeGreaterThan(0)
      hier.edit('athlete-1', () => ({ [liste]: [] }))
      if (abbruch !== 'nichts') hier.plan = (_n, method) => (method === 'GET' ? undefined : abbruch)
      await hier.sync()
      hier.plan = null
      hier.edit('athlete-1', () => ({ [liste]: vorher }))
      for (let i = 0; i < 3; i++) for (const d of [hier, dort]) await d.sync()
      for (const d of [hier, dort]) {
        expect(d.conflicts).toEqual([])
        expect(d.athlete('athlete-1')![liste].map((e) => e.id).sort()).toEqual(vorher.map((e) => e.id).sort())
      }
    })
  }
}
