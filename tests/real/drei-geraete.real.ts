import { expect, test, type Request, type Route } from '@playwright/test'
import type { StoredWorkout } from '../../src/lib/store/localStore'
import { emptyAthlete } from '../../src/lib/store/schema'
import { abgleichen, aktiver, anmelden, bestand, konflikte, messen, ruhe, tagebuch, tagebuchKennung, type Geraet } from './geraet'
import { anstossen, ausgelaufen, haltestelle, nachgleichen } from './handgriffe'
import { neu, offen } from './schicht'
import { API, dokumente, festhalten, konto, reihen, type Konto } from './stack'

/**
 * Y6 bis Y8 der Fremdprüfung (tests/fremdpruefung-zufall.spec.ts auf cloud/abnahme-abgleich)
 * an der echten Datenbank: drei Geräte mit demselben Tag, und eine Person, die gelöscht wird,
 * während ein anderes Gerät für sie ein Training erfasst. Anfragen werden wirklich angehalten.
 */
test.afterEach(async () => {
  for (const g of offen.splice(0)) {
    expect.soft(g.fremd, `${g.name}: keine Adresse ausser 127.0.0.1`).toEqual([])
    await g.context.close()
  }
})

const reihenSchreiben = (r: Request, u: URL) => r.method() === 'POST' && u.pathname.endsWith('/rpc/push_series')
const kilo = async (g: Geraet) => (await aktiver(g)).diary.map((d) => d.weightKg)
/** Die dortige Fassung je offener Frage; `null`: dort gelöscht. */
const gefragt = async (g: Geraet) => (await konflikte(g)).map((c) => (c.theirs as { weightKg?: number } | null)?.weightKg ?? null)
const tageImKonto = (k: Konto) => reihen(k.id).filter((r) => r.kind === 'diary' && !r.deleted_at).map((r) => r.payload.weightKg)

/** Drei angemeldete Geräte mit demselben Bestand; danach trägt jedes ohne Netz denselben Tag ein: A 71, B 72, C 73. */
async function dreiMitDemselbenTag(browser: Parameters<typeof neu>[0], nr: string) {
  const k = await konto(nr)
  const a = await neu(browser, 'A')
  await anmelden(a, k)
  a.netz = false
  await messen(a, 3000)
  await abgleichen(a)
  const [b, c] = [await neu(browser, 'B'), await neu(browser, 'C')]
  for (const g of [b, c]) {
    await anmelden(g, k)
    await abgleichen(g)
  }
  for (const [g, gewicht, kennung] of [[a, 71, '1-a'], [b, 72, '2-b'], [c, 73, '3-c']] as const) {
    await tagebuch(g, { gewicht })
    await tagebuchKennung(g, kennung)
  }
  return { k, a, b, c }
}
/** Das Gerät liest, `dann` geschieht dazwischen, es schreibt einmal und ist danach ohne Netz: kein zweiter Lauf räumt auf. */
async function einmalSchreiben(g: Geraet, dann: () => Promise<unknown>) {
  let stufe = 0
  const weg = async (route: Route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fallback()
    if (stufe > 0) return route.abort('internetdisconnected')
    if (!reihenSchreiben(req, new URL(req.url()))) return route.fallback()
    stufe = 1
    await dann()
    stufe = 2
    return route.fallback()
  }
  await g.context.route(`${API}/rest/**`, weg)
  await anstossen(g)
  await expect.poll(() => stufe, { timeout: 120_000 }).toBe(2)
  await ruhe(g, 4_000)
  g.netz = false
  await g.context.unroute(`${API}/rest/**`, weg)
}
/** Alle offenen Fragen eines Geräts gleich beantworten, mit Netz. */
async function beantworten(g: Geraet, wahl: 'local' | 'server') {
  if ((await konflikte(g)).length === 0) return
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const frage = g.page.getByTestId(`conflict-keep-${wahl}`)
  for (let i = 0; i < 4; i++) {
    if (!(await frage.first().waitFor({ timeout: 5_000 }).then(() => true, () => false))) break
    // Kurz nach der letzten Antwort kann die Karte noch dastehen und beim Klick verschwinden.
    const ging = await frage.first().click({ timeout: 8_000 }).then(() => true, () => false)
    await ruhe(g)
    if (!ging) break
  }
  g.netz = false
}

for (const wahl of ['local', 'server'] as const)
  test(`Y6 drei Geräte tragen denselben Tag ein, zwei davon gleichzeitig: ein Eintrag je Tag, C wird gefragt, «${wahl}» gilt überall`, async ({ browser }) => {
    test.setTimeout(420_000)
    const { k, a, b, c } = await dreiMitDemselbenTag(browser, 'y6')
    // A schreibt, nachdem B gelesen und bevor B geschrieben hat.
    await einmalSchreiben(b, () => abgleichen(a))

    const verlauf: { wer: string; tage: unknown; fragen: unknown; konto: unknown }[] = []
    const lauf = async (g: Geraet) => {
      await nachgleichen(g)
      g.netz = false
      verlauf.push({ wer: g.name, tage: await kilo(g), fragen: await gefragt(g), konto: tageImKonto(k) })
    }
    const mitte = tageImKonto(k)
    await lauf(c)
    await lauf(b)
    // Nach der Tagesregel steht die Frage auf jedem Gerät. Hier antwortet nur C, je einmal für jeden anderen Wert.
    const frageAnB = await gefragt(b)
    await lauf(c)
    const frageAnC = await gefragt(c)
    await beantworten(c, wahl)
    for (let i = 0; i < 2; i++)
      for (const g of [c, a, b]) {
        await lauf(g)
        if (g === c) await beantworten(c, wahl)
      }
    const ende = { a: await kilo(a), b: await kilo(b), c: await kilo(c), konto: tageImKonto(k) }
    festhalten(`y6-${wahl}`, { mitte, frageAnC, verlauf, ende })
    expect.soft(verlauf.filter((v) => (v.tage as unknown[]).length !== 1).map((v) => `${v.wer} ${JSON.stringify(v.tage)}`), 'je Tag ein Eintrag, nach jedem Lauf').toEqual([])
    expect.soft([frageAnB.length, frageAnC.length], 'B und C werden gefragt').toEqual([1, 1])
    // «server» nimmt C den eigenen Wert zweimal ab; welcher der beiden anderen zuletzt dasteht, sagt die Kennung.
    const soll = [wahl === 'local' ? 73 : ende.c[0]]
    expect(wahl === 'local' || soll[0] === 71 || soll[0] === 72).toBe(true)
    expect(ende).toEqual({ a: soll, b: soll, c: soll, konto: soll })
    for (const g of [a, b, c]) expect(await gefragt(g), `${g.name} wird nichts mehr gefragt`).toEqual([])
  })

test('Y7 eine Frage zum Tag ist offen, da kommt ein dritter Wert: der erste wird nicht still überschrieben', async ({ browser }) => {
  test.setTimeout(420_000)
  const { k, a, b, c } = await dreiMitDemselbenTag(browser, 'y7')
  let frageAnB: unknown = null
  await einmalSchreiben(c, async () => {
    await abgleichen(a)
    await abgleichen(b)
    frageAnB = await gefragt(b)
  })
  const mitte = tageImKonto(k)
  // Alle gleichen weiter ab, noch hat niemand geantwortet.
  const verlauf: object[] = []
  for (let i = 0; i < 3; i++)
    for (const g of [b, a, c]) {
      await nachgleichen(g)
      g.netz = false
      verlauf.push({ wer: g.name, tage: await kilo(g), fragen: await gefragt(g), konto: tageImKonto(k) })
    }
  const zuSehen = new Set<unknown>([...tageImKonto(k), ...(await Promise.all([a, b, c].flatMap((g) => [kilo(g), gefragt(g)]))).flat()])
  festhalten('y7', { frageAnB, mitte, verlauf, zuSehen: [...zuSehen] })
  expect(frageAnB, 'Ausgangslage: B wird nach 71 gefragt').toEqual([71])
  expect([71, 72, 73].filter((w) => !zuSehen.has(w)), 'jeder der drei Werte steht irgendwo oder wird gefragt').toEqual([])
})

const ZWEITE = 'p2-0000-4000-8000-000000000002'
/** Bestand ohne Oberfläche ändern: ein Training der zweiten Person. */
async function training(g: Geraet, id: string, titel: string) {
  const um = new Date().toISOString()
  const w: StoredWorkout = { id, day: um.slice(0, 10), title: titel, exercises: [{ id: `${id}-e`, exerciseKey: 'custom', customName: 'Kniebeuge', sets: [{ id: `${id}-s`, weightKg: 100, reps: 5, rir: null }] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: um, updatedAt: um }
  g.netz = false
  await g.page.goto('/icon-192.png')
  await g.page.evaluate(([wer, neues]) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes.find((x: { id: string }) => x.id === wer).workouts.push(neues)
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, [ZWEITE, w] as const)
}
const trainings = async (g: Geraet) => (await bestand(g)).athletes.find((x) => x.id === ZWEITE)?.workouts.map((w) => w.title) ?? null

for (const gleichzeitig of [false, true])
  test(`Y8 Person auf B gelöscht, auf A inzwischen ein Training für sie erfasst${gleichzeitig ? ', während die Löschung hochgeht' : ' (nacheinander)'}: jemand wird gefragt`, async ({ browser }) => {
    test.setTimeout(300_000)
    const k = await konto('y8', 'coach')
    const a = await neu(browser, 'A')
    await anmelden(a, k)
    a.netz = false
    await messen(a, 3000)
    const zweite = { ...emptyAthlete(ZWEITE), name: 'Person Zwei', createdAt: new Date().toISOString() }
    zweite.profile = { ...zweite.profile, onboardingCompletedAt: zweite.createdAt }
    await a.page.goto('/icon-192.png')
    await a.page.evaluate((z) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      d.athletes.push(z)
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, zweite)
    await training(a, 'w1', 'Alt')
    await abgleichen(a)
    const b = await neu(browser, 'B')
    await anmelden(b, k)
    await abgleichen(b)
    const vorher = await trainings(b)
    await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    const zeile = b.page.locator('li').filter({ hasText: 'Person Zwei' }).filter({ has: b.page.getByRole('button', { name: 'Athlet löschen' }) }).last()
    await zeile.getByRole('button', { name: 'Athlet löschen' }).click()
    await zeile.getByRole('button', { name: 'Endgültig löschen', exact: true }).click()
    await expect.poll(async () => (await bestand(b)).athletes.some((x) => x.id === ZWEITE)).toBe(false)

    await training(a, 'w2', 'Neu')
    if (!gleichzeitig) await abgleichen(a)
    const halt = gleichzeitig ? await haltestelle(b, (r, u) => r.method() === 'PATCH' && u.pathname.endsWith('/athlete_documents') && (r.postData() ?? '').includes('deleted_at')) : null
    const stand = async () => ({ fragen: (await konflikte(b)).length, trainings: reihen(k.id).filter((r) => r.athlete_id === ZWEITE && !r.deleted_at).map((r) => r.entry_id) })
    const schritte: object[] = [await stand()]
    if (!gleichzeitig) {
      // Der Abgleich beim Laden zuerst für sich: schon danach muss die Frage stehen, und sie muss stehen bleiben.
      b.netz = true
      const davor = b.anfragen.length
      await b.page.goto('/profil', { waitUntil: 'domcontentloaded' })
      await ausgelaufen(b, davor)
      schritte.push(await stand())
    }
    const seit = b.anfragen.length
    await anstossen(b)
    let dort: unknown = null
    if (halt) {
      await halt.erreicht
      await abgleichen(a)
      dort = reihen(k.id).filter((r) => r.athlete_id === ZWEITE && !r.deleted_at).map((r) => r.entry_id)
      halt.frei()
    }
    await ausgelaufen(b, seit)
    b.netz = false
    schritte.push(await stand())
    for (const g of [a, b, a]) {
      await nachgleichen(g)
      g.netz = false
    }
    const ende = {
      a: await trainings(a), b: await trainings(b), fragen: [(await konflikte(a)).length, (await konflikte(b)).length],
      konto: { geloescht: dokumente(k.id).find((d) => d.athlete_id === ZWEITE)?.deleted_at != null, trainings: reihen(k.id).filter((r) => r.athlete_id === ZWEITE).map((r) => ({ id: r.entry_id, weg: !!r.deleted_at, inhalt: r.payload.title ?? null })) },
    }
    festhalten(`y8-${gleichzeitig ? 'gleichzeitig' : 'nacheinander'}`, { vorher, dort, schritte, ende })
    expect(vorher, 'Ausgangslage auf B').toEqual(['Alt'])
    if (gleichzeitig) expect(dort, 'As Training stand im Konto, bevor die Löschung ankam').toEqual(['w1', 'w2'])
    expect((ende.a ?? []).includes('Neu') || ende.fragen[0] + ende.fragen[1] > 0, JSON.stringify(ende)).toBe(true)
  })
