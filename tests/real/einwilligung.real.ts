import { expect, test } from '@playwright/test'
import { abgleichen, aktiver, anmelden, befinden, messen, widerrufen, einwilligen, type Geraet } from './geraet'
import { ausgelaufen, haltestelle, nachgleichen } from './handgriffe'
import { neu, offen } from './schicht'
import { ausfuehren, APP, dbKurz, festhalten, konto, reihen, sql, type Konto } from './stack'

/**
 * Einwilligung in den Abgleich gesundheitsnaher Angaben auf zwei Geräten. Betreiberregel: Eine Zusage, die ohne
 * Netz gegeben wurde, hebt keinen Widerruf auf, von dem das Gerät nichts wusste. Geprüft an der Zeile in
 * `sensitive_consents` und an den Reihen in der Datenbank, nicht an der Anzeige allein.
 */
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

const zusage = (k: Konto) => sql<{ granted_at: string; withdrawn_at: string | null; updated_at: string }>(`select granted_at, withdrawn_at, updated_at from public.sensitive_consents where user_id = '${k.id}'`)[0] ?? null
/** Schlaf und Stress in lebenden Zeilen und im Dokument. */
const oben = (k: Konto) => ({
  reihen: reihen(k.id).filter((r) => !r.deleted_at && (r.payload.sleepHours != null || r.payload.stress != null)).map((r) => ({ schlaf: r.payload.sleepHours ?? null, stress: r.payload.stress ?? null })),
  dokumente: sql<{ n: number }>(`select count(*)::int as n from public.athlete_documents where owner_id = '${k.id}' and document::text ~ '"(sleepHours|stress)": *[0-9]'`)[0].n,
})
const NICHTS = { reihen: [], dokumente: 0 }
const schlaf = async (g: Geraet) => (await aktiver(g)).diary.map((d) => d.sleepHours).filter((x) => x != null)
const zeigt = async (g: Geraet) => {
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  const stand = g.page.getByTestId('sensitive-setting-state')
  await expect(stand).toBeVisible({ timeout: 20_000 })
  await g.page.waitForTimeout(500)
  return { stand: await stand.getAttribute('data-state'), fragtNeu: (await g.page.getByTestId('sensitive-grant').count()) > 0, hinweis: (await g.page.getByTestId('sensitive-overruled').count()) > 0 }
}
/** Zustimmen ohne Netz: die Wahl steht nur auf dem Gerät. */
async function ohneNetzZustimmen(g: Geraet) {
  g.netz = false
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  if (!(await g.page.getByTestId('sensitive-grant').count())) await g.page.getByTestId('sensitive-ask').click()
  await g.page.getByTestId('sensitive-setting-age').check()
  await g.page.getByTestId('sensitive-grant').click()
  await expect(g.page.getByTestId('sensitive-setting-state')).toHaveAttribute('data-state', 'granted', { timeout: 20_000 })
}
const aktualisieren = (g: Geraet) => g.context.route(`${APP}/**`, (r) => r.continue({ headers: { ...r.request().headers(), 'x-fassung': 'neu' } }))
async function zwei(browser: Parameters<typeof neu>[0], nr: string, uhrMs = 0) {
  const k = await konto(nr)
  const a = await neu(browser, 'A', { uhrMs })
  await anmelden(a, k)
  await messen(a, 3000)
  await abgleichen(a)
  const b = await neu(browser, 'B')
  // Mit REAL_B_NEU=1 hinter der Weiche: A läuft mit der Fassung davor, B mit der neuen.
  if (process.env.REAL_B_NEU === '1') await aktualisieren(b)
  await anmelden(b, k)
  await abgleichen(b)
  return { k, a, b }
}
async function lage(k: Konto, a: Geraet, b: Geraet) {
  return { zeile: zusage(k), oben: oben(k), a: { schlaf: await schlaf(a), ...(await zeigt(a)) }, b: { schlaf: await schlaf(b), ...(await zeigt(b)) } }
}

for (const uhrMs of [0, 2 * 3_600_000])
  test(`W1 A stimmt ohne Netz zu, B stimmt zu und widerruft, dann kommt A ans Netz (Uhr von A ${uhrMs / 3_600_000} h voraus): der Widerruf bleibt, nichts geht hoch, A fragt neu`, async ({ browser }) => {
    const { k, a, b } = await zwei(browser, `w1-${uhrMs ? 2 : 0}`, uhrMs)
    a.netz = false
    await befinden(a, { schlaf: 7.5, stress: 3 })
    await ohneNetzZustimmen(a)
    await einwilligen(b)
    await widerrufen(b)
    const widerruf = zusage(k)
    await nachgleichen(a)
    const gleich = { zeile: zusage(k), oben: oben(k) }
    for (const g of [b, a, b]) await nachgleichen(g)
    const ende = await lage(k, a, b)
    festhalten(`w1-${uhrMs ? 2 : 0}`, { widerruf, gleich, ende, datenbank: dbKurz(k.id) })
    expect(widerruf?.withdrawn_at, 'Ausgangslage: widerrufen').toBeTruthy()
    expect.soft(gleich, 'gleich nach dem Verbinden').toEqual({ zeile: expect.objectContaining({ withdrawn_at: widerruf.withdrawn_at }), oben: NICHTS })
    expect.soft(ende.zeile.withdrawn_at, 'der Widerruf am Ende').toBe(widerruf.withdrawn_at)
    expect.soft(ende.oben, 'Gesundheitsnahes in der Datenbank').toEqual(NICHTS)
    expect.soft(ende.a, 'A behält die Angaben, sagt es und fragt neu').toEqual({ schlaf: [7.5], stand: 'withdrawn', fragtNeu: true, hinweis: true })
    expect(ende.b.stand).toBe('withdrawn')
  })

for (const zeileDa of [false, true])
  test(`W2 der Widerruf kommt genau zwischen Lesen und Schreiben von A an (${zeileDa ? 'die Einwilligung galt schon' : 'es gab noch keine Zeile'}): er bleibt`, async ({ browser }) => {
    const { k, a, b } = await zwei(browser, `w2-${zeileDa ? 'da' : 'leer'}`)
    await befinden(a, { schlaf: 7.5 })
    await ohneNetzZustimmen(a)
    if (zeileDa) await einwilligen(b)
    const h = await haltestelle(a, (req, url) => ['POST', 'PATCH'].includes(req.method()) && url.pathname.endsWith('/sensitive_consents'))
    const seit = a.anfragen.length
    a.netz = true
    await a.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await h.erreicht
    const vorher = zusage(k)
    if (!zeileDa) await einwilligen(b)
    await widerrufen(b)
    const widerruf = zusage(k)
    h.frei()
    await ausgelaufen(a, seit)
    const gleich = { zeile: zusage(k), oben: oben(k) }
    for (const g of [a, b, a]) await nachgleichen(g)
    const ende = await lage(k, a, b)
    festhalten(`w2-${zeileDa ? 'da' : 'leer'}`, { vorher, widerruf, gleich, ende })
    expect(vorher === null, 'Ausgangslage').toBe(!zeileDa)
    expect(widerruf?.withdrawn_at, 'Ausgangslage: widerrufen').toBeTruthy()
    expect.soft(gleich.zeile.withdrawn_at, 'gleich danach').toBe(widerruf.withdrawn_at)
    expect.soft(gleich.oben).toEqual(NICHTS)
    expect.soft(ende.zeile.withdrawn_at, 'am Ende').toBe(widerruf.withdrawn_at)
    expect.soft(ende.oben).toEqual(NICHTS)
    expect(ende.a).toEqual({ schlaf: [7.5], stand: 'withdrawn', fragtNeu: true, hinweis: true })
  })

for (const [nr, uhrMs] of [['0', 0], ['2', 2 * 3_600_000], ['-2', -2 * 3_600_000]] as const)
  test(`W3 A kennt den Widerruf und stimmt danach bewusst neu zu, ohne Netz (Uhr von A ${nr} h voraus): die neue Zusage gilt überall`, async ({ browser }) => {
    const { k, a, b } = await zwei(browser, `w3-${nr}`, uhrMs)
    await einwilligen(b)
    await widerrufen(b)
    await befinden(a, { schlaf: 7.5 })
    await nachgleichen(a)
    const kennt = await zeigt(a)
    await ohneNetzZustimmen(a)
    const vorNetz = zusage(k)
    for (const g of [a, b, a]) await nachgleichen(g)
    const ende = await lage(k, a, b)
    festhalten(`w3-${nr}`, { kennt, vorNetz, ende })
    expect(kennt.stand, 'Ausgangslage: A weiss vom Widerruf').toBe('withdrawn')
    expect(vorNetz.withdrawn_at, 'ohne Netz ändert sich nichts').toBeTruthy()
    expect.soft(ende.zeile.withdrawn_at).toBeNull()
    expect.soft(ende.oben.reihen).toEqual([{ schlaf: 7.5, stress: null }])
    expect.soft(ende.a).toEqual({ schlaf: [7.5], stand: 'granted', fragtNeu: false, hinweis: false })
    expect(ende.b).toEqual({ schlaf: [7.5], stand: 'granted', fragtNeu: false, hinweis: false })
  })

test('W4 nach überstimmter Zusage stimmt A noch einmal zu, jetzt mit Wissen: das gilt', async ({ browser }) => {
  const { k, a, b } = await zwei(browser, 'w4')
  await befinden(a, { schlaf: 7.5 })
  await ohneNetzZustimmen(a)
  await einwilligen(b)
  await widerrufen(b)
  await nachgleichen(a)
  const ueberstimmt = await zeigt(a)
  await a.page.getByTestId('sensitive-setting-age').check()
  a.netz = true
  await a.page.getByTestId('sensitive-grant').click()
  await expect(a.page.getByTestId('sensitive-setting-state')).toHaveAttribute('data-state', 'granted', { timeout: 30_000 })
  for (const g of [a, b]) await nachgleichen(g)
  const ende = await lage(k, a, b)
  festhalten('w4', { ueberstimmt, ende })
  expect(ueberstimmt).toEqual({ stand: 'withdrawn', fragtNeu: true, hinweis: true })
  expect.soft(ende.zeile.withdrawn_at).toBeNull()
  expect(ende).toMatchObject({ oben: { reihen: [{ schlaf: 7.5 }] }, a: { stand: 'granted', hinweis: false }, b: { schlaf: [7.5], stand: 'granted' } })
})

test.describe('alte App-Fassung daneben', () => {
  test.skip(process.env.REAL_FASSUNGEN !== '1' || !process.env.REAL_ALT_BAUM, 'REAL_FASSUNGEN=1 und REAL_ALT_BAUM fehlen')
  test.afterEach(() => { if (process.env.REAL_GRENZE === '1') ausfuehren(`select public.set_consent_rule('sensitive', false); select public.set_app_gate('documents', 0), public.set_app_gate('health', 0)`) })
  test('W5 auf dem neuen Gerät widerrufen, das alte gleicht weiter ab: der Widerruf bleibt, und nichts Gesundheitsnahes liegt danach auf dem Server', async ({ browser }) => {
    const { k, a, b } = await zwei(browser, 'w5')
    // B bekommt die neue App, A bleibt alt.
    await aktualisieren(b)
    await einwilligen(b)
    await widerrufen(b)
    const widerruf = zusage(k)
    // Die Grenze steigt erst jetzt: Vorher hat die alte App ganz gewöhnlich abgeglichen.
    if (process.env.REAL_GRENZE === '1') ausfuehren(`select public.set_app_gate('documents', 53, 'Fremdprüfung: Widerruf'), public.set_app_gate('health', 53, 'Fremdprüfung: Widerruf'); select public.set_consent_rule('sensitive', true)`)
    await befinden(a, { schlaf: 7.5 })
    // Mit Fassungsgrenze (SRV-1) weist der Server die alte App ab: ihr Abgleich wird nie fertig.
    const alt = process.env.REAL_GRENZE === '1' ? { warten: false } : {}
    await abgleichen(a, alt)
    if (process.env.REAL_GRENZE === '1') await a.page.waitForTimeout(3_000)
    const nachAlt = { zeile: zusage(k), oben: oben(k) }
    for (let i = 0; i < 2; i++) await nachgleichen(b)
    const nachNeu = { zeile: zusage(k), oben: oben(k), schlafB: await schlaf(b) }
    await abgleichen(a, alt)
    if (process.env.REAL_GRENZE === '1') await a.page.waitForTimeout(3_000)
    const ende = { zeile: zusage(k), oben: oben(k) }
    // Und wenn auch A aktualisiert ist?
    await aktualisieren(a)
    for (const g of [a, b, a]) await nachgleichen(g)
    const aktualisiert = { zeile: zusage(k), oben: oben(k), schlafA: await schlaf(a) }
    festhalten('w5', { widerruf, nachAlt, nachNeu, ende, aktualisiert })
    expect.soft(aktualisiert.oben, 'nach dem Aktualisieren von A').toEqual(NICHTS)
    expect.soft(aktualisiert.schlafA).toEqual([7.5])
    expect.soft(nachAlt.zeile.withdrawn_at, 'die alte App rührt den Widerruf nicht an').toBe(widerruf.withdrawn_at)
    expect.soft(ende.zeile.withdrawn_at).toBe(widerruf.withdrawn_at)
    expect.soft(nachAlt.oben, 'nach dem Abgleich der alten App').toEqual(NICHTS)
    expect(ende.oben, 'am Ende').toEqual(NICHTS)
  })
})
