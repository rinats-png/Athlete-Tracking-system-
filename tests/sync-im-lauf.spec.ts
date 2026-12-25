import { expect, test } from '@playwright/test'
import { changeHealth, grantConsent } from '../src/domain/health'
import { deriveKey, newSalt, type HealthKeys } from '../src/lib/health/crypto'
import type { StoredAthlete, StoredLabEntry } from '../src/lib/store/localStore'
import { Geraet, KernServer, person, storeOf } from './syncKern'
import { USER, workout } from './syncServer'

/**
 * Dieselbe Person handelt an DIESEM Gerät, während es abgleicht: gelöscht bleibt
 * gelöscht, Erfasstes kommt hinauf, gleich in welche Lücke es fällt. Befunde B1
 * und B2 der zehnten Fremdprüfung (docs/cloud/FREMDPRUEFUNG-SOFORTKORREKTUR.md),
 * hier für die Fassung mit Abgleichstand je Eintrag. Geprüft wird an einem
 * zweiten Gerät: Dort steht, was wirklich im Konto liegt.
 */
const AT = '2026-12-01T08:00:00.000Z'
const now = () => new Date().toISOString()
const lab = (id: string, at: string): StoredLabEntry => ({ id, day: '2026-12-01', marker: 'ferritin', value: 48, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, note: '', createdAt: at, updatedAt: at }) as StoredLabEntry
const einheit = (id: string, at: string) => ({ ...workout(id, id), createdAt: at, updatedAt: at })

let key: HealthKeys
test.beforeAll(async () => {
  key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
})

const einheiten = (a: StoredAthlete) => a.workouts.map((w) => w.id).sort()
const labor = (a: StoredAthlete) => a.health.labs.map((l) => l.id).sort()
type Art = { name: string; ids: (a: StoredAthlete) => string[]; dazu: (g: Geraet, id: string) => void; weg: (g: Geraet, id: string) => void; lauf: (g: Geraet) => Promise<unknown> }
const ARTEN: Art[] = [
  {
    name: 'Einheit',
    ids: einheiten,
    dazu: (g, id) => g.edit('athlete-1', (a) => ({ workouts: [...a.workouts, einheit(id, now())] })),
    weg: (g, id) => g.edit('athlete-1', (a) => ({ workouts: a.workouts.filter((w) => w.id !== id) })),
    lauf: (g) => g.sync(),
  },
  {
    name: 'Laborwert',
    ids: labor,
    dazu: (g, id) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, (h) => ({ ...h, labs: [...h.labs, lab(id, now())] }), now()) })),
    weg: (g, id) => g.edit('athlete-1', (a) => ({ health: changeHealth(a.health, (h) => ({ ...h, labs: h.labs.filter((l) => l.id !== id) }), now()) })),
    lauf: (g) => g.syncHealth(key),
  },
]

for (const { name, ids, dazu, weg, lauf } of ARTEN) {
  for (const erster of [true, false]) {
    for (const [was, tat, soll] of [
      ['eben Erfasstes gelöscht', (g: Geraet) => weg(g, 'x3'), ['x1', 'x2']],
      ['Älteres gelöscht', (g: Geraet) => weg(g, 'x1'), ['x2', 'x3']],
      ['neu erfasst', (g: Geraet) => dazu(g, 'x4'), ['x1', 'x2', 'x3', 'x4']],
    ] as const) {
      test(`${name}, ${erster ? 'erster' : 'späterer'} Lauf, währenddessen ${was}: gilt in jeder Lücke`, async () => {
        const falsch: string[] = []
        let anzahl = 0
        for (let luecke = 0, anfragen = 1; luecke < anfragen; luecke++) {
          const server = new KernServer()
          server.consentOf(USER, true)
          const ada = person('athlete-1', 'Ada')
          const hier = await Geraet.neu(server, storeOf({ ...ada, workouts: [einheit('x1', AT), einheit('x2', AT)], health: { ...grantConsent(ada.health, 'lab', AT), labs: [lab('x1', AT), lab('x2', AT)] } }))
          if (!erster) await lauf(hier)
          dazu(hier, 'x3')
          let n = 0
          hier.vor = async () => {
            if (n++ === luecke) tat(hier)
          }
          await lauf(hier)
          hier.vor = null
          anfragen = n
          if (n <= luecke) break
          anzahl += 1
          for (let i = 0; i < 3; i++) await lauf(hier)
          const dort = await Geraet.neu(server, name === 'Laborwert' ? storeOf(person('athlete-1', 'Ada')) : undefined)
          await lauf(dort)
          for (const [wo, g] of [['hier', hier], ['im Konto', dort]] as const) {
            const ist = JSON.stringify(ids(g.athlete('athlete-1')!))
            if (ist !== JSON.stringify(soll)) falsch.push(`Lücke ${luecke}, ${wo}: ${ist}`)
          }
        }
        expect(anzahl, 'Lücken geprüft').toBeGreaterThan(3)
        expect(falsch).toEqual([])
      })
    }
  }
}

/**
 * Befund B4 der elften Fremdprüfung: Ein ANDERES Gerät ändert etwas, nachdem dieser
 * Lauf geholt hat und bevor er endet. Merkte er sich danach die jüngste vorhandene
 * statt der jüngsten geholten Fassung, erführe dieses Gerät es nie.
 */
for (const { name, ids, dazu, weg, lauf } of ARTEN) {
  for (const schreibt of [true, false]) {
    for (const [was, tat, soll] of [
      ['gelöscht', (g: Geraet) => weg(g, 'x1'), ['x2']],
      ['neu erfasst', (g: Geraet) => dazu(g, 'x4'), ['x1', 'x2', 'x4']],
    ] as const) {
      test(`${name}, an einem anderen Gerät ${was}, während dieses ${schreibt ? 'schreibt' : 'nur liest'}: kommt aus jeder Lücke an`, async () => {
        const falsch: string[] = []
        let anzahl = 0
        for (let luecke = 0, anfragen = 1; luecke < anfragen; luecke++) {
          const server = new KernServer()
          server.consentOf(USER, true)
          const ada = person('athlete-1', 'Ada')
          const dort = await Geraet.neu(server, storeOf({ ...ada, workouts: [einheit('x1', AT), einheit('x2', AT)], health: { ...grantConsent(ada.health, 'lab', AT), labs: [lab('x1', AT), lab('x2', AT)] } }))
          await lauf(dort)
          const hier = await Geraet.neu(server, name === 'Laborwert' ? storeOf(person('athlete-1', 'Ada')) : undefined)
          for (const g of [hier, dort, hier]) await lauf(g)
          expect(ids(hier.athlete('athlete-1')!), 'Ausgang').toEqual(['x1', 'x2'])
          if (schreibt) dazu(hier, 'x9')
          let n = 0
          hier.vor = async () => {
            if (n++ !== luecke) return
            tat(dort)
            await lauf(dort)
          }
          await lauf(hier)
          hier.vor = null
          anfragen = n
          if (n <= luecke) break
          anzahl += 1
          for (let i = 0; i < 3; i++) for (const g of [hier, dort]) await lauf(g)
          for (const [wo, g] of [['hier', hier], ['dort', dort]] as const) {
            const ist = JSON.stringify(ids(g.athlete('athlete-1')!))
            if (ist !== JSON.stringify(schreibt ? [...soll, 'x9'] : soll)) falsch.push(`Lücke ${luecke}, ${wo}: ${ist}`)
          }
        }
        expect(anzahl, 'Lücken geprüft').toBeGreaterThan(1)
        expect(falsch).toEqual([])
      })
    }
  }
}
