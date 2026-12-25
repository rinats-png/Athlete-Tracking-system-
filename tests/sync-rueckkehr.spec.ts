import { expect, test } from '@playwright/test'
import type { StoredAthlete } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, filledStore } from './syncServer'

/**
 * Zurück zum alten Wert, während eine Antwort verloren ging. A ändert, das Geänderte
 * kommt an, A erfährt es nicht. B sieht es und stellt den alten Wert bewusst wieder
 * her. A liest danach genau das, was es zuletzt kannte: Das heisst NICHT, dass sein
 * Schreiben nie ankam. Ohne Frage überschriebe A, was B eben entschieden hat.
 *
 * Gefunden von der Architekturprüfung. Ohne Browser, gegen eine NACHBILDUNG des
 * Servers. Nur synthetische Daten.
 */

const NOW = '2026-12-20T10:00:00.000Z'
type Tag = StoredAthlete['diary'][number]
const tag = (felder: Partial<Tag>): Tag => ({ id: 'd1', day: '2026-12-05', weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: NOW, updatedAt: NOW, ...felder })
const bestand = filledStore().athletes[0]
const einheit = bestand.workouts.slice(0, 1)

interface Fall {
  was: string
  alt: Partial<StoredAthlete>
  neu: (a: StoredAthlete) => Partial<StoredAthlete>
  /** Wie der Mensch an B den alten Stand wiederherstellt. */
  zurueck: (a: StoredAthlete) => Partial<StoredAthlete>
  lies: (a: StoredAthlete) => unknown
  /** Im Tagebuch steht in den Listen, dass B das Geänderte vor sich hatte: Dort gilt seine Entscheidung ohne Frage. */
  belegt?: true
}
const FAELLE: Fall[] = [
  { was: 'Gewicht im Tagebuch geändert', alt: { diary: [tag({ weightKg: 80 })] }, neu: () => ({ diary: [tag({ weightKg: 81 })] }), zurueck: () => ({ diary: [tag({ weightKg: 80 })] }), lies: (a) => a.diary[0]?.weightKg, belegt: true },
  { was: 'Gewicht im Tagebuch geleert', alt: { diary: [tag({ weightKg: 80, steps: 9000 })] }, neu: () => ({ diary: [tag({ steps: 9000 })] }), zurueck: () => ({ diary: [tag({ weightKg: 80, steps: 9000 })] }), lies: (a) => a.diary[0]?.weightKg, belegt: true },
  { was: 'Gewicht im Tagebuch ergänzt', alt: { diary: [tag({ steps: 9000 })] }, neu: () => ({ diary: [tag({ steps: 9000, weightKg: 80 })] }), zurueck: () => ({ diary: [tag({ steps: 9000 })] }), lies: (a) => a.diary[0]?.weightKg, belegt: true },
  { was: 'ein neuer Tag, dort um ein Feld gekürzt', alt: {}, neu: () => ({ diary: [tag({ steps: 9000, weightKg: 80 })] }), zurueck: () => ({ diary: [tag({ steps: 9000 })] }), lies: (a) => a.diary[0]?.weightKg, belegt: true },
  { was: 'eine Einheit umbenannt', alt: { workouts: einheit }, neu: (a) => ({ workouts: a.workouts.map((w) => ({ ...w, title: 'Neu' })) }), zurueck: () => ({ workouts: einheit }), lies: (a) => a.workouts[0]?.title },
  { was: 'eine Einheit gelöscht', alt: { workouts: einheit }, neu: () => ({ workouts: [] }), zurueck: () => ({ workouts: einheit }), lies: (a) => a.workouts.length },
  { was: 'ein Messergebnis berichtigt', alt: { results: bestand.results }, neu: (a) => ({ results: a.results.map((r, i) => (i === 0 ? { ...r, score: Number(r.score) + 7 } : r)) }), zurueck: () => ({ results: bestand.results }), lies: (a) => a.results[0]?.score },
  { was: 'die Notiz am Athleten geändert', alt: { notes: 'alt' }, neu: () => ({ notes: 'neu' }), zurueck: () => ({ notes: 'alt' }), lies: (a) => a.notes },
]

async function paar(alt: Partial<StoredAthlete>) {
  const server = new KernServer()
  server.consentOf(USER, true)
  const a = await Geraet.neu(server, storeOf(person('athlete-1', 'Ich', alt), person('u-anna', 'Anna')))
  await a.sync()
  const b = await Geraet.neu(server)
  await b.sync()
  return { server, a, b }
}
const ich = (d: Geraet) => d.athlete('athlete-1')!

for (const { was, alt, neu, zurueck, lies, belegt } of FAELLE) {
  test(`${was}, Antwort verloren; drüben gesehen und bewusst zurückgestellt: ${belegt ? 'das gilt' : 'es wird gefragt'}`, async () => {
    const { a, b } = await paar(alt)
    const vorher = lies(ich(a))
    a.edit('athlete-1', neu)
    const geaendert = lies(ich(a))
    a.plan = (_n, method) => (method === 'GET' ? undefined : 'lost')
    await a.sync()
    a.plan = null
    await b.sync()
    expect(lies(ich(b)), 'B sieht das Geänderte').toEqual(geaendert)
    b.edit('athlete-1', zurueck)
    const entschieden = lies(ich(b))
    await b.sync()
    for (const d of [a, b, a]) await d.sync()
    expect(lies(ich(b)), 'was B entschieden hat, steht noch').toEqual(vorher ?? lies(ich(b)))
    if (belegt) {
      for (const d of [a, b]) {
        expect(d.conflicts).toEqual([])
        expect(lies(ich(d))).toEqual(entschieden)
      }
      return
    }
    expect(a.conflicts.length, 'A fragt').toBe(1)
    // Und die Antwort gilt, auf beiden Geräten.
    await a.decide(a.conflicts[0], 'mine')
    for (const d of [a, b, a]) await d.sync()
    for (const d of [a, b]) {
      expect(d.conflicts).toEqual([])
      expect(lies(ich(d))).toEqual(geaendert)
    }
  })

  test(`${was}, nicht angekommen, und niemand sonst ändert etwas: ohne Frage überall`, async () => {
    const { a, b } = await paar(alt)
    a.edit('athlete-1', neu)
    const geaendert = lies(ich(a))
    a.plan = (_n, method) => (method === 'GET' ? undefined : 'offline')
    await a.sync()
    a.plan = null
    for (const d of [b, a, b]) await d.sync()
    for (const d of [a, b]) {
      expect(d.conflicts).toEqual([])
      expect(lies(ich(d))).toEqual(geaendert)
    }
  })
}

/**
 * Die Gegenseite: Gefragt wird nur, was WIRKLICH unterwegs war. Was der Lauf erst noch senden wollte, als er
 * abbrach oder von vorn begann, kann niemand drüben gesehen und zurückgestellt haben.
 */
for (const { was, stoere } of [
  { was: 'das Dokument wurde abgelehnt, die Einträge gingen nicht hinaus', stoere: 'zugleich' },
  { was: 'die Verbindung riss beim Dokument, die Einträge gingen nicht hinaus', stoere: 'offline' },
] as const) {
  test(`${was}; drüben ändert jemand ein anderes Feld desselben Tages: beides gilt, ohne Frage`, async () => {
    const { a, b } = await paar({ diary: [tag({ steps: 9000 })], notes: 'alt' })
    a.edit('athlete-1', () => ({ diary: [tag({ steps: 9000, weightKg: 80 })], profile: { ...ich(a).profile, heightCm: 180 } }))
    const drueben = async () => {
      b.edit('athlete-1', () => ({ diary: [tag({ steps: 9500 })], ...(stoere === 'zugleich' ? { notes: 'neu' } : {}) }))
      await b.sync()
    }
    let einmal = true
    if (stoere === 'zugleich') {
      a.vor = async (method, url) => {
        if (!einmal || method === 'GET' || !url.includes('athlete_documents')) return
        einmal = false
        await drueben()
      }
    } else a.plan = (_n, method) => (method === 'GET' ? undefined : 'offline')
    await a.sync()
    a.vor = null
    a.plan = null
    if (stoere === 'offline') await drueben()
    for (const d of [a, b, a]) await d.sync()
    for (const d of [a, b]) {
      expect(d.conflicts).toEqual([])
      expect([ich(d).diary[0].steps, ich(d).diary[0].weightKg, ich(d).profile.heightCm, ich(d).notes]).toEqual([9500, 80, 180, stoere === 'zugleich' ? 'neu' : 'alt'])
    }
  })
}

/**
 * Und umgekehrt: A nimmt SEINE Änderung zurück, bevor es weiss, dass sie ankam, und B hat inzwischen etwas Drittes
 * eingetragen. A steht danach auf dem alten gemeinsamen Stand, als hätte es nichts getan; ohne Frage gälte das Dritte.
 */
const DRITTES: { was: string; alt: Partial<StoredAthlete>; neu: Partial<StoredAthlete>; drittes: Partial<StoredAthlete>; lies: (a: StoredAthlete) => unknown }[] = [
  { was: 'Gewicht im Tagebuch', alt: { diary: [tag({ steps: 9000, weightKg: 80 })] }, neu: { diary: [tag({ steps: 9000, weightKg: 81 })] }, drittes: { diary: [tag({ steps: 9000, weightKg: 77 })] }, lies: (a) => a.diary[0]?.weightKg ?? null },
  { was: 'Gewicht im Tagebuch, vorher leer', alt: { diary: [tag({ steps: 9000 })] }, neu: { diary: [tag({ steps: 9000, weightKg: 81 })] }, drittes: { diary: [tag({ steps: 9000, weightKg: 77 })] }, lies: (a) => a.diary[0]?.weightKg ?? null },
  { was: 'Gewicht im Tagebuch, dort geleert', alt: { diary: [tag({ steps: 9000, weightKg: 80 })] }, neu: { diary: [tag({ steps: 9000, weightKg: 81 })] }, drittes: { diary: [tag({ steps: 9000 })] }, lies: (a) => a.diary[0]?.weightKg ?? null },
  { was: 'ein Tag, dort gelöscht', alt: { diary: [tag({ weightKg: 80 })] }, neu: { diary: [tag({ weightKg: 81 })] }, drittes: { diary: [] }, lies: (a) => a.diary[0]?.weightKg ?? null },
  { was: 'der Name einer Einheit', alt: { workouts: einheit }, neu: { workouts: einheit.map((w) => ({ ...w, title: 'Neu' })) }, drittes: { workouts: einheit.map((w) => ({ ...w, title: 'Drittes' })) }, lies: (a) => a.workouts[0]?.title ?? null },
  { was: 'ein Messergebnis', alt: { results: bestand.results }, neu: { results: bestand.results.map((r) => ({ ...r, score: 7 })) }, drittes: { results: bestand.results.map((r) => ({ ...r, score: 9 })) }, lies: (a) => a.results[0]?.score ?? null },
  { was: 'ein Messergebnis, dort gelöscht', alt: { results: bestand.results }, neu: { results: bestand.results.map((r) => ({ ...r, score: 7 })) }, drittes: { results: [] }, lies: (a) => a.results[0]?.score ?? null },
  { was: 'die Notiz am Athleten', alt: { notes: 'alt' }, neu: { notes: 'neu' }, drittes: { notes: 'drittes' }, lies: (a) => a.notes },
]
for (const { was, alt, neu, drittes, lies } of DRITTES)
  for (const antwort of ['mine', 'theirs'] as const)
    test(`${was}: geändert, Antwort verloren, dort etwas Drittes, hier zurückgenommen: es wird gefragt, und «${antwort === 'mine' ? 'hier' : 'dort'}» gilt überall`, async () => {
      const { a, b } = await paar(alt)
      const vorher = lies(ich(a))
      a.edit('athlete-1', () => neu)
      a.plan = (_n, method) => (method === 'GET' ? undefined : 'lost')
      await a.sync()
      a.plan = null
      await b.sync()
      b.edit('athlete-1', () => drittes)
      const dort = lies(ich(b))
      await b.sync()
      a.edit('athlete-1', () => alt)
      await a.sync()
      expect(a.conflicts.length, 'A fragt').toBe(1)
      await a.decide(a.conflicts[0], antwort)
      for (const d of [a, b, a]) await d.sync()
      for (const d of [a, b]) {
        expect(d.conflicts).toEqual([])
        expect(lies(ich(d))).toEqual(antwort === 'mine' ? vorher : dort)
      }
    })
