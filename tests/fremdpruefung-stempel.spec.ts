import { expect, test } from '@playwright/test'
import { grantConsent } from '../src/domain/health'
import { changeHealth } from '../src/domain/health'
import { deriveKey, newSalt } from '../src/lib/health/crypto'
import { Geraet, KernServer, person, storeOf } from './syncKern'

/**
 * Fremdprüfung GZ-1 (docs/sprint/FREMDPRUEFUNG-P0.md). Gefunden mit `KYDON_SAAT=70082` in `gesundheit-zufall`.
 *
 * Ging beim Anlegen eines Eintrags eine Uhr vor, liegt sein Stempel in der Zukunft. Jede Änderung bekommt dann
 * «letzter Stempel + 1 ms», auf jedem Gerät denselben. Zwei verschiedene Fassungen sehen für den Abgleich gleich aus.
 */
const TAG = 86_400_000
for (const [wie, vor] of [['Uhr beim Anlegen einen Tag vor', TAG], ['Uhr beim Anlegen zehn Minuten vor', 600_000], ['Gegenprobe: Uhr richtig', 0]] as const)
  for (const danach of ['ändert', 'löscht'] as const)
    test(`GZ-1 ${wie}, A ${danach} noch einmal: Die Fassung von B geht nicht still verloren`, async () => {
      const key = (await deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', newSalt()))!
      const server = new KernServer()
      const ada = person('athlete-1', 'Ada')
      const start = '2026-12-01T08:00:00.000Z'
      const a = await Geraet.neu(server, storeOf({ ...ada, health: grantConsent(ada.health, 'lab', start) }))
      const b = await Geraet.neu(server, storeOf(person('athlete-1', 'Ada')))
      const pause = () => new Promise((r) => setTimeout(r, 5))
      const setzt = (g: Geraet, value: number | null, shift = 0) => {
        const at = new Date(Date.now() + shift).toISOString()
        g.edit('athlete-1', (x) => ({
          health: changeHealth(x.health, (h) => {
            const alt = h.labs.find((l) => l.id === 'l1')
            const neu = { id: 'l1', day: '2026-12-01', marker: 'ferritin', value: value ?? 0, unit: 'µg/l', refLow: 30, refHigh: 400, lab: 'Labor', time: '07:40', fasting: true, trainingDayBefore: false, cyclePhase: null, infection: false, note: '', createdAt: at, updatedAt: at, ...(alt ? { grant: alt.grant } : {}) }
            return { ...h, labs: value == null ? [] : [neu as (typeof h.labs)[number]] }
          }, at),
        }))
      }
      const gleicht = async (g: Geraet) => { expect((await g.syncHealth(key)).ok).toBe(true); await pause() }
      const wert = (g: Geraet) => g.athlete('athlete-1')!.health.labs.map((l) => l.value)
      const gesichert = async () => (await Promise.all([a, b].flatMap((g) => g.k.readUnsent().map((c) => g.k.unsentData(c.at))))).flatMap((d) => d?.athletes.flatMap((x) => x.health.labs.map((l) => l.value)) ?? [])

      for (const g of [a, b, a]) await gleicht(g)
      setzt(a, 100, vor)
      for (const g of [a, b]) await gleicht(g)
      expect(wert(b)).toEqual([100])

      setzt(a, 101); await pause()
      setzt(b, 102)
      await gleicht(a)
      await gleicht(b)
      expect(wert(b), 'B behält seine Fassung').toEqual([102])
      expect(await gesichert(), 'die von A liegt als Sicherung da').toEqual([101])

      setzt(a, danach === 'ändert' ? 103 : null)
      for (const g of [a, b, a, b]) await gleicht(g)
      expect([...wert(a), ...wert(b), ...(await gesichert())], `A ${wert(a)}, B ${wert(b)}, gesichert ${await gesichert()}`).toContain(102)
    })
