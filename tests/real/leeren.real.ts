import { expect, test } from '@playwright/test'
import { abgleichen, aktiver, anmelden, geraet, konflikte, messen, werte, type Geraet } from './geraet'
import { bestandSetzen, dbWerte } from './handgriffe'
import { dokumente, festhalten, konto } from './stack'

/**
 * Auf B eine Angabe im Profil leeren, danach müssen beide Geräte weiter in beide
 * Richtungen abgleichen. Bis Commit 181b2814 kam die leere Auswahl als Wert an, den das
 * Schema nicht liest, und der Abgleich des anderen Geräts stand.
 * Vorlage mit nachgestelltem Server: tests/abnahme-leeren.spec.ts.
 */
const offen: Geraet[] = []
test.afterEach(async () => {
  for (const g of offen.splice(0)) {
    expect.soft(g.fremd, `${g.name}: keine Adresse ausser 127.0.0.1`).toEqual([])
    await g.context.close()
  }
})
const neu = async (...args: Parameters<typeof geraet>) => {
  const g = await geraet(...args)
  offen.push(g)
  return g
}

const FELDER = {
  performanceLevel: { nr: 'l1', wert: 'trained', label: /Leistungsniveau|Leistungsstufe/, leer: null },
  birthDate: { nr: 'l2', wert: '1995-04-02', label: /Geburtsdatum/, leer: null },
  dominantSide: { nr: 'l3', wert: 'left', label: /Dominante Seite|Starke Seite/, leer: null },
  constraints: { nr: 'l4', wert: 'Knie', label: /Einschränkungen/, leer: '' },
} as const

for (const [feld, { nr, wert, label, leer }] of Object.entries(FELDER))
  test(`${nr.toUpperCase()} auf B geleert («${feld}»): beide Geräte gleichen weiter in beide Richtungen ab`, async ({ browser }) => {
    const angabe = async (g: Geraet) => ((await aktiver(g)).profile as unknown as Record<string, unknown>)[feld]
    const k = await konto(nr)
    const a = await neu(browser, 'A')
    await anmelden(a, k)
    a.netz = false
    await messen(a, 3000)
    await bestandSetzen(a, { profile: { [feld]: wert } })
    await abgleichen(a)
    const b = await neu(browser, 'B')
    await anmelden(b, k)
    await abgleichen(b)
    expect([await werte(b), await angabe(b)], 'Ausgangslage auf B').toEqual([[3000], wert])

    await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const eingabe = b.page.getByLabel(label).first()
    await eingabe.waitFor({ state: 'attached' })
    await b.page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true }))
    if ((await eingabe.evaluate((e) => e.tagName)) === 'SELECT') await eingabe.selectOption('')
    else await eingabe.fill('')
    await eingabe.blur()
    await expect.poll(() => angabe(b), 'auf B geleert').toEqual(leer)

    await messen(b, 3100)
    await abgleichen(b)
    await abgleichen(a)
    const hin = { a: await werte(a), angabe: await angabe(a) }
    await messen(a, 3200)
    await abgleichen(a)
    await abgleichen(b)
    await messen(b, 3300)
    await abgleichen(b)
    await abgleichen(a)
    const ende = { a: await werte(a), b: await werte(b), db: dbWerte(k.id), angaben: [await angabe(a), await angabe(b)], konflikte: [await konflikte(a), await konflikte(b)] }
    festhalten(nr, { hin, ende, profil: dokumente(k.id).map((d) => d.document.profile) })
    const alle = [3000, 3100, 3200, 3300]
    expect(hin).toEqual({ a: [3000, 3100], angabe: leer })
    expect(ende).toEqual({ a: alle, b: alle, db: alle, angaben: [leer, leer], konflikte: [[], []] })
  })
