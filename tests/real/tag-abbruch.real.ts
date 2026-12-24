import { expect, test } from '@playwright/test'
import { abgleichen, aktiver, anmelden, entscheiden, geraet, konflikte, messen, syncStand, tagebuch, tagebuchKennung, type Geraet } from './geraet'
import { anstossen, ausgelaufen } from './handgriffe'
import { festhalten, konto, reihen, type Konto } from './stack'

/**
 * Zwei Geräte legen denselben Tag an, jedes unter eigener Kennung und mit anderem
 * Gewicht. A führt zusammen, fragt, und beim Hochladen bricht die Verbindung ab:
 * bevor die Anfrage den Server erreicht oder nachdem er geschrieben hat, nur die
 * Antwort geht verloren. Danach darf der Tag weder im Konto noch auf B fehlen.
 *
 * Mit nachgestelltem Server und Zufall: tests/sync-zufall.spec.ts (Saat 172).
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
const imKonto = (k: Konto) => reihen(k.id).filter((r) => r.kind === 'diary').map((r) => ({ id: r.entry_id, weg: !!r.deleted_at, kg: r.deleted_at ? null : r.payload.weightKg }))
const lebend = (k: Konto) => imKonto(k).filter((r) => !r.weg).map((r) => r.kg)
/** Tagesregel: solange gefragt wird, gelten BEIDE Werte, in der Liste der einen lebenden Zeile. Mehr als eine Zeile ergibt mehr als eine Liste. */
const listen = (k: Konto) => reihen(k.id).filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => ((r.payload as { felder?: { weightKg?: { live: { v: number }[] } } }).felder?.weightKg?.live ?? []).map((e) => e.v).sort())
const kilo = async (g: Geraet) => (await aktiver(g)).diary.map((d) => d.weightKg)

const FAELLE = (['vor', 'nach'] as const).flatMap((art) => [
  ...(['abgeglichen', 'geantwortet'] as const).flatMap((erst) => (['local', 'server'] as const).map((wahl) => ({ art, erst, wahl, bleibt: 'A' as 'A' | 'B' }))),
  { art, erst: 'abgeglichen' as const, wahl: 'local' as const, bleibt: 'B' as 'A' | 'B' },
])
for (const { art, erst, wahl, bleibt } of FAELLE)
  test(`derselbe Tag, Abbruch ${art === 'vor' ? 'vor' : 'nach'} dem Ankommen, erst ${erst}, «${wahl}», Kennung von ${bleibt} bleibt: der Tag fehlt nirgends`, async ({ browser }) => {
    const k = await konto('ta')
    const a = await neu(browser, 'A')
    await anmelden(a, k)
    a.netz = false
    await messen(a, 3000)
    await abgleichen(a)
    const b = await neu(browser, 'B')
    await anmelden(b, k)
    await abgleichen(b)
    await tagebuch(b, { gewicht: 87 })
    await tagebuchKennung(b, bleibt === 'A' ? '2-b' : '1-b')
    await abgleichen(b)
    await tagebuch(a, { gewicht: 82 })
    await tagebuchKennung(a, bleibt === 'A' ? '1-a' : '2-a')

    // Jedes Schreiben der Reihen bricht ab, solange die Störung steht; Lesen geht.
    const seit = a.anfragen.length
    a.stoerungen.push({ trifft: (m, pfad) => m === 'POST' && pfad.endsWith('/rpc/push_series'), art, dauernd: true })
    await anstossen(a)
    await ausgelaufen(a, seit)
    a.netz = false
    a.stoerungen.splice(0)
    const gestoert = a.anfragen.slice(seit).filter((x) => x.was.includes(art === 'vor' ? 'vorher abgebrochen' : 'Antwort verloren')).length
    const abgebrochen = { gestoert, konto: imKonto(k), a: await kilo(a), fragen: (await konflikte(a)).length }

    let dazwischen: object | null = null
    if (erst === 'abgeglichen') {
      await abgleichen(a)
      const nachA = imKonto(k)
      await abgleichen(b)
      dazwischen = { nachA, listen: listen(k), a: await kilo(a), b: await kilo(b), fragen: (await syncStand(a)).conflicts.length }
    }
    // Erst ohne Netz ins Profil: sonst gliche schon das Laden ab, bevor geantwortet ist.
    await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const gefragt = await a.page.getByTestId('conflict').first().waitFor({ timeout: 15_000 }).then(() => true, () => false)
    if (gefragt) await entscheiden(a, wahl)
    for (const g of [a, b, a]) await abgleichen(g)
    const ende = { lebend: lebend(k), a: await kilo(a), b: await kilo(b), fragen: [(await konflikte(a)).length, (await konflikte(b)).length] }
    festhalten(`ta-${art}-${erst}-${wahl}-${bleibt}`, { abgebrochen, dazwischen, gefragt, ende, konto: imKonto(k) })

    expect(abgebrochen, 'Ausgangslage: gestört, zusammengeführt, gefragt').toMatchObject({ a: [82], fragen: 1 })
    expect(gestoert, 'Ausgangslage: das Schreiben brach ab').toBeGreaterThan(0)
    if (dazwischen) expect(dazwischen, 'solange gefragt wird, stehen beide Werte in der Liste des Tages, und jedes Gerät zeigt seinen').toMatchObject({ listen: [[82, 87]], a: [82], b: [87], fragen: 1 })
    expect(gefragt).toBe(true)
    const soll = [wahl === 'local' ? 82 : 87]
    expect(ende).toEqual({ lebend: soll, a: soll, b: soll, fragen: [0, 0] })
  })
