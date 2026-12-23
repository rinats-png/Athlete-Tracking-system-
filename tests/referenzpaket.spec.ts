import { expect, test } from '@playwright/test'
import { sicherGleich, verpackt } from '../scripts/referenzpaket'
import { REFERENZBASIS } from '../src/data/referenceBase/index'
import { entpackt } from '../src/data/referenceBase/paket'
import { BASIS_REFERENCES, BASIS_WITHHELD, referencesFromBase, withheldFromBase } from '../src/data/referencesBase'

/** Das ausgelieferte Paket trägt die Referenzbasis ohne Prüfangaben; vergleichen muss es genau wie der volle Bestand. */
test('gekürzter Bestand: dieselben Vergleiche, Sperren und Quellenangaben, deutlich kleiner', () => {
  const voll = REFERENZBASIS.eintraege
  const paket = verpackt(voll)
  const kurz = entpackt(paket)
  expect(kurz.map((e) => e.id)).toEqual(voll.map((e) => e.id))
  expect(referencesFromBase(kurz)).toEqual(BASIS_REFERENCES)
  expect(withheldFromBase(kurz)).toEqual(BASIS_WITHHELD)
  expect(kurz.map((e) => e.pruefung.leser)).toEqual(voll.map((e) => e.pruefung.leser))
  expect(JSON.stringify(paket).length).toBeLessThan(JSON.stringify(voll).length / 8)
  expect(JSON.stringify(paket)).not.toContain('messverfahren')
})

test('der Bau bricht ab, sobald eine Kürzung einen Vergleich ändert', () => {
  const voll = REFERENZBASIS.eintraege
  const kurz = entpackt(verpackt(voll))
  expect(() => sicherGleich(voll, kurz)).not.toThrow()
  const mitAuflage = kurz.findIndex((e) => e.verfahren.appVorgaben && BASIS_REFERENCES.some((r) => r.id === e.id))
  const ohne = kurz.map((e, i) => (i === mitAuflage ? { ...e, verfahren: { ...e.verfahren, appVorgaben: undefined } } : e))
  expect(() => sicherGleich(voll, ohne)).toThrow('vergleicht anders')
  // Die SJFT-Klassen stehen nur noch im Archiv; ihre Rundung gehört trotzdem ins Paket.
  const ohneRundung = kurz.map((e) => (e.statistik.art === 'stufen' ? { ...e, statistik: { ...e.statistik, rundung: undefined } } : e)) as typeof kurz
  expect(() => sicherGleich(voll, ohneRundung)).toThrow('vergleicht anders')
  const ohneLeser = kurz.map((e) => ({ ...e, pruefung: {} })) as unknown as typeof kurz
  expect(() => sicherGleich(voll, ohneLeser)).toThrow('vergleicht anders')
})
