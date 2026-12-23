import { expect, test } from '@playwright/test'
import { abgleichen, aktiver, anmelden, befinden, einwilligen, entscheiden, konflikte, messen, syncStand, tagebuch, tagebuchKennung, widerrufen, type Geraet } from './geraet'
import { ausgelaufen, haltestelle, anstossen, nachgleichen } from './handgriffe'
import { neu, offen } from './schicht'
import { dbKurz, festhalten, konto, reihen, sql, type Konto } from './stack'

/**
 * Drei Fehler, die am nachgebauten Server gefunden wurden (`widerruf-tag`, `inhaltsbeleg`, `sync-rueckkehr`), hier
 * mit zwei Browsern am echten Stapel: ein Abgleich, der nach einem Widerruf nie mehr fertig wird, und eine bewusste
 * Rückkehr zum alten Wert, die ein Gerät still überschreibt, weil es die Antwort auf sein Schreiben nie bekam.
 */
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})
const tage = async (g: Geraet) => (await aktiver(g)).diary.map((d) => ({ kg: d.weightKg, schlaf: d.sleepHours }))
const imKonto = (k: Konto) => reihen(k.id).filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => ({ id: r.entry_id, kg: r.payload.weightKg ?? null, schlaf: r.payload.sleepHours ?? null }))
/** Gibt es seit `ab` einen vollständig abgeschlossenen Abgleich? Nur dann rückt der Zeitpunkt vor. */
async function fertig(g: Geraet) {
  const vor = (await syncStand(g)).lastSyncedAt
  await nachgleichen(g)
  const nach = (await syncStand(g)).lastSyncedAt
  g.netz = false
  return nach !== null && nach !== vor
}
const pushSeries = (m: string, p: string) => m === 'POST' && p.endsWith('/rpc/push_series')

for (const widerruf of [false, true])
  test(`X1 derselbe Tag gleichzeitig auf zwei Geräten${widerruf ? ', dazwischen wird widerrufen' : ' (Gegenprobe ohne Widerruf)'}: der Abgleich wird auf beiden fertig`, async ({ browser }) => {
    test.setTimeout(400_000)
    const k = await konto('x1')
    const a = await neu(browser, 'A')
    await anmelden(a, k)
    await messen(a, 3000)
    await abgleichen(a)
    await einwilligen(a)
    const b = await neu(browser, 'B')
    await anmelden(b, k)
    await abgleichen(b)
    a.netz = b.netz = false
    await befinden(a, { schlaf: 7 })
    await tagebuchKennung(a, 'a0000000-0000-4000-8000-00000000000a')
    await tagebuch(b, { gewicht: 71 })
    await tagebuchKennung(b, 'b0000000-0000-4000-8000-00000000000b')
    // B hat schon gelesen, als die Zeile von A ankommt; danach kommt B nicht mehr zum Lesen.
    const halt = await haltestelle(b, (r, u) => pushSeries(r.method(), u.pathname))
    const seit = b.anfragen.length
    await anstossen(b)
    await halt.erreicht
    await abgleichen(a)
    const zwei = { nurA: imKonto(k) }
    b.stoerungen.push({ trifft: (m, p) => m === 'GET' && p.includes('/rest/v1/athlete_'), art: 'fehler', dauernd: true })
    halt.frei()
    await ausgelaufen(b, seit)
    b.netz = false
    b.stoerungen.length = 0
    const beide = imKonto(k)
    if (widerruf) await widerrufen(a)
    const gefragt: number[][] = []
    for (let i = 0; i < 3; i++) for (const g of [a, b]) {
      await nachgleichen(g)
      gefragt.push([(await konflikte(g)).length])
      if ((await konflikte(g)).length) await entscheiden(g, 'local')
      g.netz = false
    }
    const ende = { fertig: [await fertig(a), await fertig(b)], a: await tage(a), b: await tage(b), konto: imKonto(k), fragen: [(await konflikte(a)).length, (await konflikte(b)).length] }
    const schlafOben = sql(`select 1 from public.athlete_series where owner_id = '${k.id}' and payload::text ~ '"sleepHours": *7'`).length
    festhalten(`x1-${widerruf ? 'widerruf' : 'ohne'}`, { zwei, beide, gefragt, ende, schlafOben, datenbank: dbKurz(k.id) })
    expect(beide.length, 'Ausgangslage: der Tag steht unter zwei Kennungen im Konto').toBe(2)
    expect.soft(ende.fertig, 'der Abgleich wird fertig').toEqual([true, true])
    expect.soft(ende.konto.map((x) => x.kg), 'ein Eintrag für den Tag').toEqual([71])
    expect.soft([ende.a.length, ende.b.length]).toEqual([1, 1])
    expect(schlafOben, 'gesundheitsnahe Angaben im Konto').toBe(widerruf ? 0 : 1)
  })

/** Das Gewicht dieses Tages auf dem Gerät setzen, auch leeren; ohne Netz, wie es die Oberfläche tut. */
async function gewicht(g: Geraet, kg: number | null) {
  g.netz = false
  if (kg != null) return tagebuch(g, { gewicht: kg })
  await g.page.goto('/tagebuch', { waitUntil: 'domcontentloaded' })
  const feld = g.page.getByLabel(/^Gewicht/).first()
  await feld.fill('')
  await feld.blur()
  await expect.poll(async () => (await aktiver(g)).diary.every((d) => d.weightKg == null)).toBe(true)
}

for (const [nr, was, vorher, gesendet, verborgen] of [
  ['X2', 'ändert 80 auf 79, B stellt 80 wieder her', 80, 79, false],
  ['X3', 'leert 80, B trägt 80 bewusst wieder ein', 80, null, false],
  ['X4', 'trägt 79 neu ein und hat dort Schlaf ohne Einwilligung, B leert das Gewicht bewusst', null, 79, true],
] as const)
  for (const verloren of [true, false])
    test(`${nr} A ${was}; die Antwort an A ${verloren ? 'ging verloren' : 'kam an (Gegenprobe)'}: nichts wird still überschrieben`, async ({ browser }) => {
      test.setTimeout(400_000)
      const k = await konto(nr.toLowerCase())
      const a = await neu(browser, 'A')
      await anmelden(a, k)
      await messen(a, 3000)
      // Eine Notiz hält den Tag am Leben, wenn das Gewicht leer ist; bei X4 tut es der Schlaf, der nie hinausgeht.
      if (verborgen) await befinden(a, { schlaf: 7.5 })
      else await tagebuch(a, { gewicht: 80, notiz: 'bleibt' })
      await abgleichen(a)
      const b = await neu(browser, 'B')
      await anmelden(b, k)
      await abgleichen(b)
      await gewicht(a, gesendet)
      if (verloren) a.stoerungen.push({ trifft: pushSeries, art: 'nach', dauernd: true })
      await nachgleichen(a)
      a.netz = false
      a.stoerungen.length = 0
      const kam = imKonto(k)
      await abgleichen(b)
      const siehtB = (await tage(b)).map((t) => t.kg)
      await gewicht(b, vorher)
      await abgleichen(b)
      const wieder = imKonto(k)
      await nachgleichen(a)
      a.netz = false
      const fragen = (await konflikte(a)).length
      await nachgleichen(b)
      b.netz = false
      const ende = { a: await tage(a), b: await tage(b), konto: imKonto(k), fragen: [fragen, (await konflikte(b)).length] }
      festhalten(`${nr.toLowerCase()}-${verloren ? 'verloren' : 'kam-an'}`, { kam, siehtB, wieder, ende })
      const kg = (z: { kg: unknown }[]) => z[0]?.kg ?? null
      expect(kg(kam), 'Ausgangslage: das Gesendete ist angekommen').toBe(gesendet)
      expect(siehtB[0] ?? null, 'Ausgangslage: B sieht es').toBe(gesendet)
      expect(kg(wieder), 'Ausgangslage: B hat es zurückgestellt').toBe(vorher)
      if (!verloren) expect.soft(ende.fragen, 'ohne verlorene Antwort gibt es nichts zu fragen').toEqual([0, 0])
      expect.soft(kg(ende.konto), 'im Konto').toBe(vorher)
      expect(ende.fragen[0] > 0 || kg(ende.a) === vorher, JSON.stringify(ende)).toBe(true)
    })
