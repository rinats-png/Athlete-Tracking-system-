import { expect, test } from '@playwright/test'
import { AltesGeraet, baueAlteApp } from './altesGeraet'
import { AUSGELIEFERT, vorhanden } from './altKern'
import { Geraet, KernServer } from './syncKern'
import { USER, workout } from './syncServer'

/**
 * F1: Was die ausgelieferte App als «gesehen» vermerkte, ist kein Beleg, dass sie es kannte. Ein neuerer Wert vom anderen
 * Gerät (80 kg/180 cm → 77 kg/182 cm) wird nach der Aktualisierung nie still ersetzt. Nachgestellter Server, erfundene Daten.
 */
test.skip(!vorhanden(AUSGELIEFERT), 'die ältere Fassung fehlt in dieser Kopie der Versionsgeschichte')
test.beforeAll(async () => {
  test.setTimeout(170_000)
  await baueAlteApp()
})
test.beforeEach(() => test.setTimeout(120_000))

const koerper = (bodyWeightKg: number, id = 'k1', measuredOn = '2026-12-01') => ({ id, measuredOn, bodyWeightKg, bodyFatPercent: null, restingHr: null, createdAt: '2026-12-01T10:00:00.000Z' })
type Wert = { biometrics: { id: string; bodyWeightKg: number }[]; profile: { heightCm: number | null } }
const werte = (a: unknown) => { const x = a as Wert; return [x.biometrics.find((b) => b.id === 'k1')?.bodyWeightKg, x.profile.heightCm] }
const NEUER = [77, 182]

/** `ruhepuls`: Im Dokument steht Gesundheitsnahes vom alten Gerät, und niemand hat eingewilligt. */
async function altUndNeu({ ruhepuls = false, stufeA = true } = {}) {
  const server = new KernServer()
  if (!ruhepuls) server.consentOf(USER, true)
  const alt = new AltesGeraet(server)
  alt.edit((a) => ({ name: 'Ich', biometrics: [koerper(80)], profile: { ...a.profile, heightCm: 180, ...(ruhepuls ? { restingHr: 48 } : {}) } }) as never)
  for (let i = 0; i < 2; i++) expect(await alt.sync()).toMatchObject({ ok: true })
  const neu = await Geraet.neu(server)
  await neu.sync()
  neu.edit('athlete-1', (a) => ({ biometrics: a.biometrics.map((b) => ({ ...b, bodyWeightKg: 77 })), profile: { ...a.profile, heightCm: 182 } }))
  await neu.sync()
  server.skipsStale = stufeA
  const dort = () => werte(server.documents[0].document)
  expect(dort()).toEqual(NEUER)
  return { server, alt, neu, dort }
}

async function pruefe({ alt, neu, dort }: Awaited<ReturnType<typeof altUndNeu>>, stoerung?: (g: Geraet) => void) {
  let g = await alt.aktualisiert()
  if (stoerung) {
    stoerung(g)
    await g.sync()
    g.plan = null
    g = await g.neuGeladen()
  }
  for (const d of [g, neu, g, neu]) await d.sync()
  // Das zweite Gerät lädt die Seite neu und gleicht wieder ab.
  const nochmal = await neu.neuGeladen()
  await nochmal.sync()
  g = await g.neuGeladen()
  await g.sync()
  expect([dort(), werte(nochmal.athlete('athlete-1'))], 'der neuere Wert gilt im Konto und auf dem zweiten Gerät').toEqual([NEUER, NEUER])
  expect(g.conflicts.map((c) => `${c.area}:${c.fields.join('+')}`).sort(), 'gefragt wird nach beidem').toEqual(['biometrics:bodyWeightKg', 'profile:heightCm'])
  return g
}

for (const ruhepuls of [false, true])
  for (const knopf of [0, 1, 3])
    test(`${knopf ? `${knopf}-mal «Diesen Bestand hochladen»` : 'ohne Knopf'}${ruhepuls ? ', Gesundheitsnahes vom alten Gerät liegt ohne Einwilligung im Konto' : ''}: 77/182 bleibt, und es wird gefragt`, async () => {
      const lage = await altUndNeu({ ruhepuls })
      // Auf dem alten Gerät wird nur gemessen; Gewicht und Grösse fasst dort niemand an.
      lage.alt.edit((a) => ({ workouts: [...a.workouts, workout('w-alt', 'Offen')] }))
      await lage.alt.sync()
      for (let i = 0; i < knopf; i++) await lage.alt.meinerGilt()
      await pruefe(lage)
      expect(lage.neu.athlete('athlete-1')!.workouts.map((w) => w.id), 'die Messung kommt an').toEqual(['w-alt'])
    })

test('Knopf gedrückt, Messung noch nie gesendet, sofort aktualisiert: 77/182 bleibt, die Messung kommt an', async () => {
  const lage = await altUndNeu()
  await lage.alt.sync()
  expect(await lage.alt.k.resolveWithLocal('athlete-1')).toBe(true)
  lage.alt.edit((a) => ({ biometrics: [...a.biometrics, koerper(81, 'k2', '2026-12-05')] }) as never)
  await pruefe(lage)
  expect(lage.neu.athlete('athlete-1')!.biometrics.map((b) => b.id).sort()).toEqual(['k1', 'k2'])
})

// Jede Anfrage des ersten Laufs nach der Aktualisierung geht einmal schief: verloren, ohne Netz oder die Seite wird geschlossen.
for (const fehler of ['lost', 'offline', 500] as const)
  test(`Knopf gedrückt, aktualisiert, im ersten Lauf ${fehler} an jeder Stelle: 77/182 bleibt`, async () => {
    for (let stelle = 0; stelle < 14; stelle++) {
      const lage = await altUndNeu()
      await lage.alt.sync()
      await lage.alt.meinerGilt()
      await pruefe(lage, (g) => {
        g.plan = (n) => (n === stelle ? fehler : undefined)
      })
    }
  })

test('Antwort der alten App ging verloren: Ihr «Hochladen» kam ohne Stufe A noch an, danach schreibt das neue Gerät wieder 77/182', async () => {
  const lage = await altUndNeu({ stufeA: false })
  await lage.alt.sync()
  const { server } = lage
  server.faults.push({ match: (m, url) => m === 'PATCH' && url.includes('athlete_documents'), status: 'lost' })
  await lage.alt.meinerGilt().catch(() => null)
  expect(lage.dort(), 'ein Mensch hat es so gewählt').toEqual([80, 180])
  await lage.neu.sync()
  lage.neu.edit('athlete-1', (a) => ({ biometrics: a.biometrics.map((b) => ({ ...b, bodyWeightKg: 77 })), profile: { ...a.profile, heightCm: 182 } }))
  await lage.neu.sync()
  await pruefe(lage)
})

// --- Geräumte Person -----------------------------------------------------------------------------------------------------

for (const knopf of [false, true])
  for (const antwort of ['mine', 'theirs'] as const)
    test(`die Person ist gelöscht und nach 90 Tagen geräumt, dann wird aktualisiert${knopf ? ' (vorher Knopf)' : ''}: gefragt, nicht neu angelegt; Antwort ${antwort}`, async () => {
      const server = new KernServer()
      server.consentOf(USER, true)
      const alt = new AltesGeraet(server)
      alt.edit(() => ({ name: 'Ich' }))
      alt.data = { ...alt.data, athletes: [...alt.data.athletes, { ...structuredClone(alt.ich), id: 'zwei', name: 'Zwei' }] }
      for (let i = 0; i < 2; i++) await alt.sync()
      server.bury('zwei')
      if (knopf) {
        await alt.sync()
        await alt.k.resolveWithLocal('zwei')
      }
      server.documents = server.documents.filter((d) => d.athlete_id !== 'zwei')
      server.series = server.series.filter((r) => r.athlete_id !== 'zwei')
      server.purgedThrough = server.revision
      let g = await alt.aktualisiert()
      for (let i = 0; i < 3; i++) {
        await g.sync()
        expect(server.documents.map((d) => d.athlete_id), 'nicht ohne Frage neu angelegt').toEqual(['athlete-1'])
        expect(g.conflicts.map((c) => `${c.area}:${c.id}`)).toEqual(['person:zwei'])
        expect(g.athlete('zwei')?.name, 'bis zur Antwort bleibt sie auf dem Gerät').toBe('Zwei')
        g = await g.neuGeladen()
      }
      expect(await g.decide(g.conflicts[0], antwort)).toBe(true)
      for (let i = 0; i < 2; i++) await g.sync()
      expect([server.documents.some((d) => d.athlete_id === 'zwei' && !d.deleted_at), g.athlete('zwei')?.name, g.conflicts.length]).toEqual(antwort === 'mine' ? [true, 'Zwei', 0] : [false, undefined, 0])
    })
