import { expect, test } from '@playwright/test'
import { abgleichen, aktiver, anmelden, befinden, einwilligen, entscheiden, geraet, geraetKurz, konflikte, tagebuch, widerrufen, type Geraet } from './geraet'
import { dbKurz, festhalten, konto, reihen } from './stack'

/**
 * Widerruf der Einwilligung in gesundheitsnahe Angaben, während auf einem anderen
 * Gerät eine Rückfrage zu genau diesen Angaben offen ist. Die Rückfrage hält die
 * dortige Fassung fest; sie darf damit nichts ins geräumte Konto zurückbringen.
 *
 * Der Wortlaut ohne Browser und mit allen Bereichen: `tests/widerruf-festgehalten.spec.ts`.
 * Aufruf: siehe docs/sprint/ABGLEICH-REAL.md.
 */
const offen: Geraet[] = []
test.afterEach(async () => {
  for (const g of offen.splice(0)) {
    expect.soft(g.fremd, `${g.name}: keine Adresse ausser 127.0.0.1`).toEqual([])
    await g.context.close()
  }
})

const lebend = (owner: string) => reihen(owner).filter((r) => r.kind === 'diary' && !r.deleted_at)
/** Je Tagebuchzeile im Konto: Gewicht, Schlaf, Stress. */
const imKonto = (owner: string) => lebend(owner).map((r) => [r.payload.weightKg ?? null, r.payload.sleepHours ?? null, r.payload.stress ?? null])
const aufGeraet = async (g: Geraet) => (await aktiver(g)).diary.map((d) => [d.weightKg, d.sleepHours, d.stress])

for (const gewicht of [false, true])
  test(`Widerruf bei offener Rückfrage, ${gewicht ? 'auch das Gewicht ist strittig: gefragt wird nur noch danach' : 'strittig ist nur der Schlaf: sie erledigt sich'}, und nichts Gesundheitsnahes kommt ins Konto zurück`, async ({ browser }) => {
    const k = await konto(gewicht ? 'wrg' : 'wr')
    const a = await geraet(browser, 'A')
    offen.push(a)
    await anmelden(a, k)
    await einwilligen(a)
    // Ohne Gewicht trägt der Tag nur Schlaf und Befinden: gerade daran hing der Fehler.
    if (gewicht) await tagebuch(a, { gewicht: 80 }, 1)
    await befinden(a, { schlaf: 7, stress: 2 }, 1)
    await abgleichen(a)
    const b = await geraet(browser, 'B')
    offen.push(b)
    await anmelden(b, k)
    await abgleichen(b)
    expect(await aufGeraet(b), 'Ausgangslage auf B').toEqual([[gewicht ? 80 : null, 7, 2]])

    await befinden(a, { schlaf: 8 }, 1)
    if (gewicht) await tagebuch(a, { gewicht: 81 }, 1)
    await abgleichen(a)
    await befinden(b, { schlaf: 9 }, 1)
    if (gewicht) await tagebuch(b, { gewicht: 82 }, 1)
    await abgleichen(b)
    const frage = (await konflikte(b)).map((c) => [c.area, [...c.fields].sort()])
    expect(frage, 'Ausgangslage: die Rückfrage steht').toEqual([['diary', gewicht ? ['sleepHours', 'weightKg'] : ['sleepHours']]])

    await widerrufen(a)
    const geraeumt = imKonto(k.id)
    await abgleichen(b)
    const nachB = { konto: imKonto(k.id), frage: (await konflikte(b)).map((c) => [c.area, c.fields]) }
    await expect(b.page.getByTestId('conflict')).toHaveCount(gewicht ? 1 : 0)
    if (gewicht) await entscheiden(b, 'local')
    // Erst B: Es trägt die Entscheidung. Gliche A zuerst ab, sähe es sie nur, wenn B sie schon von selbst hochgeladen hat.
    for (const g of [b, a]) await abgleichen(g)
    festhalten(`widerruf-rueckfrage-${gewicht ? 'gewicht' : 'schlaf'}`, { frage, geraeumt, nachB, datenbank: dbKurz(k.id), geraete: await Promise.all([a, b].map(geraetKurz)) })

    const leer = (kg: number | null) => [[kg, null, null]]
    expect(geraeumt, 'der Widerruf hat geräumt').toEqual(leer(gewicht ? 81 : null))
    expect(nachB, 'B bringt nichts zurück').toEqual({ konto: leer(gewicht ? 81 : null), frage: gewicht ? [['diary', ['weightKg']]] : [] })
    expect(imKonto(k.id)).toEqual(leer(gewicht ? 82 : null))
    for (const g of [a, b]) expect(await konflikte(g)).toEqual([])
    // Der Widerruf betrifft das Konto: jedes Gerät behält, was bei ihm stand.
    expect(await aufGeraet(a)).toEqual([[gewicht ? 82 : null, 8, 2]])
    expect(await aufGeraet(b)).toEqual([[gewicht ? 82 : null, 9, 2]])
  })
