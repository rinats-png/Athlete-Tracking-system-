import { expect, test, type Request } from '@playwright/test'
import { abgleichen, aktiver, anmelden, koerper, konflikte, korrigieren, messen, tagebuch, type Geraet } from './geraet'
import { anstossen, ausgelaufen, bestandSetzen, haltestelle } from './handgriffe'
import { befund, befunde, neu, offen, schichtAbgleichen, schichtAnstossen, schichtFertig, serverLabor, zweiGeraete } from './schicht'
import { dokumente, festhalten, konto, reihen, type Konto } from './stack'

/**
 * Y2: Zwei Geräte gleichen GLEICHZEITIG ab. B hat die Köpfe gelesen (letzter Schreiber: B),
 * dann schreibt A, dann erst liest B den Inhalt. Hält B ihn für den eigenen, überschreibt es
 * As Änderung, ohne zu fragen — sofern B selbst etwas Ungesendetes hat.
 *
 * Die Anfrage von B wird wirklich angehalten; A gleicht inzwischen ganz ab. Zwei Stellen:
 * vor dem Lesen des Inhalts und vor dem eigenen Schreiben.
 */
test.afterEach(async () => {
  for (const g of offen.splice(0)) {
    expect.soft(g.fremd, `${g.name}: keine Adresse ausser 127.0.0.1`).toEqual([])
    await g.context.close()
  }
})

type Stelle = 'lesen' | 'schreiben'
const AN: Record<'dokument' | 'reihe' | 'gesundheit', Record<Stelle, (req: Request, url: URL) => boolean>> = {
  dokument: {
    lesen: (r, u) => r.method() === 'GET' && u.pathname.endsWith('/athlete_documents') && /(^|,)document(,|$)/.test(u.searchParams.get('select') ?? ''),
    schreiben: (r, u) => r.method() === 'PATCH' && u.pathname.endsWith('/athlete_documents'),
  },
  reihe: {
    lesen: (r, u) => r.method() === 'GET' && u.pathname.endsWith('/athlete_series'),
    schreiben: (r, u) => r.method() === 'POST' && u.pathname.endsWith('/rpc/push_series'),
  },
  gesundheit: {
    lesen: (r, u) => r.method() === 'GET' && u.pathname.endsWith('/health_entries') && (u.searchParams.get('select') ?? '').includes('payload'),
    schreiben: (r, u) => r.method() === 'POST' && u.pathname.endsWith('/health_entries'),
  },
}

/** B stösst an und wird angehalten, A gleicht ganz ab, B läuft weiter. */
async function verschraenkt(a: Geraet, b: Geraet, wo: (req: Request, url: URL) => boolean) {
  const halt = await haltestelle(b, wo)
  const seit = b.anfragen.length
  await anstossen(b)
  await halt.erreicht
  await abgleichen(a)
  halt.frei()
  await ausgelaufen(b, seit)
  b.netz = false
}

/** Beide Geräte gleich, das Dokument hat zuletzt B geschrieben. */
async function ausgangslage(browser: Parameters<typeof neu>[0], nr: string) {
  const k = await konto(nr)
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  const id = await messen(a, 3000)
  await koerper(a, { gewicht: 80 })
  await bestandSetzen(a, { notes: 'alt' })
  await tagebuch(a, { gewicht: 80 }, 1)
  await abgleichen(a)
  const b = await neu(browser, 'B')
  await anmelden(b, k)
  await abgleichen(b)
  await bestandSetzen(b, { profile: { position: 'zuletzt B' } })
  await tagebuch(b, { gewicht: 81 }, 1)
  await abgleichen(b)
  await abgleichen(a)
  return { k, a, b, id }
}
type Lage = Awaited<ReturnType<typeof ausgangslage>>
interface Bestand { notes?: string; profile?: { constraints?: string }; biometrics?: { bodyWeightKg: number | null }[]; results?: { score: number }[] }

const DOKUMENT: Record<string, { tun: (l: Lage) => Promise<unknown>; wert: (x: Bestand) => unknown; soll: unknown }> = {
  Notiz: { tun: ({ a }) => bestandSetzen(a, { notes: 'neu von A' }), wert: (x) => x.notes, soll: 'neu von A' },
  Körpergewicht: { tun: ({ a }) => koerper(a, { gewicht: 79 }), wert: (x) => x.biometrics?.map((m) => m.bodyWeightKg), soll: [79] },
  'berichtigtes Messergebnis': { tun: ({ a, id }) => korrigieren(a, id, 3050), wert: (x) => x.results?.map((r) => r.score), soll: [3050] },
}
const imKonto = (k: Konto) => dokumente(k.id)[0].document as unknown as Bestand

for (const stelle of ['lesen', 'schreiben'] as const)
  for (const [was, { tun, wert, soll }] of Object.entries(DOKUMENT))
    test(`Y2 ${was} von A, während B vor dem ${stelle === 'lesen' ? 'Lesen' : 'Schreiben'} des Dokuments steht: beide Änderungen bleiben`, async ({ browser }) => {
      const lage = await ausgangslage(browser, 'y2')
      const { k, a, b } = lage
      await tun(lage)
      await bestandSetzen(b, { profile: { constraints: 'Knie, von B' } })
      await verschraenkt(a, b, AN.dokument[stelle])
      const gleich = { konto: wert(imKonto(k)), b: wert((await aktiver(b)) as unknown as Bestand), fragen: (await konflikte(b)).length }
      for (const g of [b, a, b]) await abgleichen(g)
      const alle = [imKonto(k), (await aktiver(a)) as unknown as Bestand, (await aktiver(b)) as unknown as Bestand]
      const ende = { was: alle.map(wert), vonB: alle.map((x) => x.profile?.constraints), fragen: [(await konflikte(a)).length, (await konflikte(b)).length] }
      festhalten(`y2-${stelle}-${was.split(' ')[0]}`, { gleich, ende })
      expect(ende).toEqual({ was: [soll, soll, soll], vonB: Array(3).fill('Knie, von B'), fragen: [0, 0] })
    })

for (const stelle of ['lesen', 'schreiben'] as const)
  test(`Y2 Tagebuch: A ändert das Gewicht, während B vor dem ${stelle === 'lesen' ? 'Lesen' : 'Schreiben'} der Zeilen steht und zum selben Tag eine Notiz hat`, async ({ browser }) => {
    const { k, a, b } = await ausgangslage(browser, 'y2t')
    await tagebuch(a, { gewicht: 79 }, 1)
    await tagebuch(b, { notiz: 'Beine schwer' }, 1)
    await verschraenkt(a, b, AN.reihe[stelle])
    for (const g of [b, a, b]) await abgleichen(g)
    const kurz = (d: { weightKg?: unknown; note?: unknown }) => `${d.weightKg}/${d.note}`
    const ende = { konto: reihen(k.id).filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => kurz(r.payload)), a: (await aktiver(a)).diary.map(kurz), b: (await aktiver(b)).diary.map(kurz), fragen: [(await konflikte(a)).length, (await konflikte(b)).length] }
    festhalten(`y2-tagebuch-${stelle}`, ende)
    const soll = ['79/Beine schwer']
    expect(ende).toEqual({ konto: soll, a: soll, b: soll, fragen: [0, 0] })
  })

/** Einen Befund ändern: die Oberfläche kann ihn nur löschen und neu eintragen. */
async function befundAendern(g: Geraet, von: number, auf: number) {
  g.netz = false
  await g.page.goto('/icon-192.png')
  await g.page.evaluate(([alt, wert]) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const lab = d.athletes.find((x: { id: string }) => x.id === d.activeAthleteId).health.labs.find((l: { value: number }) => l.value === alt)
    Object.assign(lab, { value: wert, updatedAt: new Date().toISOString() })
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, [von, auf])
}
for (const stelle of ['lesen', 'schreiben'] as const)
  test(`Y2 Gesundheit: A ändert einen Befund, während B vor dem ${stelle === 'lesen' ? 'Lesen' : 'Schreiben'} der Einträge steht und selbst einen neuen hat`, async ({ browser }) => {
    const { k, eins: a, zwei: b, phrase } = await zweiGeraete(browser, 'y2g')
    // Zuletzt hat B die Zeile geschrieben.
    await befundAendern(b, 48, 47)
    await schichtAbgleichen(b, phrase)
    await schichtAbgleichen(a, phrase)
    // Damit B überhaupt Inhalt liest, liegt dort schon eine Änderung von A; die zweite kommt dazwischen.
    await befundAendern(a, 47, 49)
    if (stelle === 'lesen') {
      await schichtAbgleichen(a, phrase)
      await befundAendern(a, 49, 50)
    }
    const letzter = stelle === 'lesen' ? 50 : 49
    await befund(b, 61, '2026-06-20')
    const halt = await haltestelle(b, AN.gesundheit[stelle])
    await schichtAnstossen(b, phrase)
    await halt.erreicht
    await schichtAbgleichen(a, phrase)
    halt.frei()
    await schichtFertig(b)
    for (const g of [b, a, b]) await schichtAbgleichen(g, phrase)
    const ende = { konto: (await serverLabor(k, phrase)).lebend, a: await befunde(a), b: await befunde(b) }
    festhalten(`y2-gesundheit-${stelle}`, ende)
    const soll = [letzter, 52, 61]
    expect(ende).toEqual({ konto: soll, a: soll, b: soll })
  })
