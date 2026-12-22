import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { abgleichen, abmelden, anmelden, bestand, messen, ungesendet, werte, type Geraet } from './geraet'
import { bestandSetzen, dbWerte, eingerichtet, speicher } from './handgriffe'
import { befund, befunde, einGeraet, lebende, neu, offen, schichtAbgleichen } from './schicht'
import { API, APP, anfrage, ausfuehren, festhalten, konto, sql } from './stack'

/**
 * Zwei Konten auf einem Gerät: was B ausgibt (T3) und was geht, wenn B sein
 * Konto löscht (T5).
 *
 * Die Edge Function `delete-account` läuft im lokalen Stack nicht. Ihre Schritte
 * macht hier der Prüffall an der echten Datenbank: Kennung aus dem geprüften
 * Schlüssel, `delete_account_data`, dann das Anmeldekonto.
 */

test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

const gibtEs = (id: string) => sql(`select 1 from auth.users where id = '${id}'`).length > 0
async function loeschdienst(g: Geraet) {
  await g.context.route(`${API}/functions/v1/delete-account`, async (route) => {
    const cors = { 'access-control-allow-origin': APP, 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' }
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors })
    const wer = await anfrage((req.headers().authorization ?? '').replace(/^Bearer /, ''), 'GET', '/auth/v1/user')
    const id = (wer.body as { id?: string } | null)?.id
    if (wer.status !== 200 || !id || !/^[\da-f-]{36}$/.test(id)) return route.fulfill({ status: 401, headers: cors, json: { error: 'unauthorized' } })
    ausfuehren(`do $$ begin perform public.delete_account_data('${id}'); delete from auth.users where id = '${id}'; end $$`)
    return route.fulfill({ status: 200, headers: cors, json: { ok: true } })
  })
}
async function kontoLoeschen(g: Geraet, id: string) {
  g.netz = true
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByTestId('delete-account').click()
  await g.page.getByTestId('delete-account-confirm').click()
  await expect.poll(() => gibtEs(id), { timeout: 20_000, message: 'das Konto ist auf dem Server weg' }).toBe(false)
  await expect(g.page.locator('input[type=password]').first()).toBeVisible({ timeout: 40_000 })
}

/** A mit Abgeglichenem (3000; 48, 52) und nie Abgeglichenem (3100; 61), ohne Netz abgemeldet; danach ist B angemeldet. */
async function aDannB(browser: Parameters<typeof neu>[0], nr: string) {
  const { k: a, eins: g, phrase } = await einGeraet(browser, `${nr}a`)
  const b = await konto(`${nr}b`)
  await loeschdienst(g)
  g.netz = false
  await messen(g, 3100)
  await befund(g, 61, '2026-11-02')
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(g.page.locator('input[type=password]')).toBeVisible({ timeout: 40_000 })
  expect({ werte: dbWerte(a.id), zeilen: lebende(a) }, 'Ausgangslage: 3100 und 61 sind nirgends sonst').toEqual({ werte: [3000], zeilen: 3 })
  await anmelden(g, b)
  await expect(g.page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  return { a, b, g, phrase }
}

test('T5 B löscht sein Konto vor dem Bestand von A: As nie Abgeglichenes überlebt und kommt nach As Anmeldung an', async ({ browser }) => {
  const { a, b, g, phrase } = await aDannB(browser, 't5')
  await kontoLoeschen(g, b.id)
  const danach = { werte: await werte(g), befunde: await befunde(g), konto: { a: gibtEs(a.id), b: gibtEs(b.id) } }
  await anmelden(g, a)
  await abgleichen(g)
  await schichtAbgleichen(g, phrase)
  const ende = { server: dbWerte(a.id), zeilen: lebende(a), werte: await werte(g), befunde: await befunde(g) }
  const vonB = Object.entries(await speicher(g.page)).filter(([k, v]) => k.includes(b.id) || v.includes(b.id)).map(([k]) => k.replaceAll(b.id, '<B>'))
  festhalten('t5', { danach, ende, vonB })
  expect.soft(danach).toEqual({ werte: [3000, 3100], befunde: [48, 52, 61], konto: { a: true, b: false } })
  expect.soft(vonB, 'auf dem Gerät nennt nichts mehr das gelöschte Konto').toEqual([])
  expect(ende).toEqual({ server: [3000, 3100], zeilen: 4, werte: [3000, 3100], befunde: [48, 52, 61] })
})

test('T5b B beginnt einen eigenen Bestand und löscht dann sein Konto: As Sicherung bleibt, Bs Einträge gehen', async ({ browser }) => {
  const { a, b, g } = await aDannB(browser, 't5b')
  await g.page.getByTestId('foreign-begin').click()
  await expect(g.page.getByTestId('foreign-store')).toHaveCount(0, { timeout: 20_000 })
  await g.page.waitForTimeout(1_000)
  await eingerichtet(g)
  await bestandSetzen(g, { name: 'Berta', notes: 'pruefnotiz-von-b' })
  await messen(g, 2222)
  await abgleichen(g)
  await kontoLoeschen(g, b.id)
  const reste = Object.entries(await speicher(g.page)).filter(([, v]) => v.includes('pruefnotiz-von-b') || v.includes(b.id)).map(([k]) => k.replaceAll(b.id, '<B>'))
  await anmelden(g, a)
  // Das Gerät hat jetzt keinen Bestand mehr: A beginnt mit dem Einstieg, wie auf einem neuen.
  await g.page.waitForTimeout(1_000)
  await eingerichtet(g)
  await abgleichen(g)
  const kopien = (await ungesendet(g)).map((c) => ({ werte: c.data.athletes.flatMap((x) => x.results.map((r) => Number(r.score))).sort(), befunde: c.data.athletes.flatMap((x) => x.health.labs.map((l) => l.value)).sort() }))
  festhalten('t5b', { reste, kopien, werte: await werte(g), server: dbWerte(a.id) })
  expect.soft(reste, 'von B bleibt auf dem Gerät nichts').toEqual([])
  expect(kopien, 'die Sicherung für A trägt alles').toEqual([{ werte: [3000, 3100], befunde: [48, 52, 61] }])
  expect(dbWerte(a.id)).toEqual([3000])
})

test('T5c Gegenprobe: wer allein auf dem Gerät ist und sein Konto löscht, hinterlässt dort nichts', async ({ browser }) => {
  const { k, eins: g } = await einGeraet(browser, 't5c')
  await loeschdienst(g)
  await kontoLoeschen(g, k.id)
  const reste = Object.entries(await speicher(g.page)).filter(([, v]) => v.includes(k.id) || /"value":\s*(48|52)\b/.test(v) || /"score":\s*3000\b/.test(v)).map(([name]) => name.replaceAll(k.id, '<K>'))
  festhalten('t5c', { reste, zeilen: sql(`select 1 from public.health_entries where owner_id = '${k.id}'`).length })
  expect(reste).toEqual([])
  expect(sql(`select 1 from public.health_entries where owner_id = '${k.id}'`).length).toBe(0)
})

test('T3 B gibt vor dem Bestand von A Dateien aus: keine trägt Gesundheitsangaben von A, die von A selbst schon', async ({ browser }, info) => {
  const { eins: g } = await einGeraet(browser, 't3a')
  const b = await konto('t3b', 'coach')
  const ausgeben = async (wer: string) => {
    await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
    await expect(g.page.getByTestId('sync-panel')).toBeVisible({ timeout: 20_000 })
    const out: Record<string, { angeboten: boolean; laborwerte: boolean; messwert: boolean }> = {}
    for (const name of ['Exportieren', 'Athlet ausgeben']) {
      const knopf = g.page.getByRole('button', { name, exact: true }).first()
      if (!(await knopf.isVisible().catch(() => false))) { out[name] = { angeboten: false, laborwerte: false, messwert: false }; continue }
      const [datei] = await Promise.all([g.page.waitForEvent('download'), knopf.click()])
      const pfad = info.outputPath(`${wer}-${name}.json`.replace(' ', '-'))
      await datei.saveAs(pfad)
      const text = readFileSync(pfad, 'utf8')
      out[name] = { angeboten: true, laborwerte: /"marker"|"value":\s*(48|52)\b/.test(text), messwert: /"score":\s*3000\b/.test(text) }
    }
    return out
  }
  // Als Trainer: nur dort gibt es «Athlet ausgeben».
  await g.page.goto('/icon-192.png')
  await g.page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    localStorage.setItem('kydon.data.v1', JSON.stringify({ ...d, role: 'coach' }))
  })
  const vonA = await ausgeben('A')
  await abmelden(g)
  await anmelden(g, b)
  await expect(g.page.getByTestId('foreign-store')).toBeVisible({ timeout: 20_000 })
  const vonB = await ausgeben('B')
  festhalten('t3', { vonA, vonB, rolle: (await bestand(g)).role })
  expect.soft(vonA.Exportieren, 'Gegenprobe: As eigene Datei ist vollständig').toEqual({ angeboten: true, laborwerte: true, messwert: true })
  expect(Object.values(vonB).filter((x) => x.laborwerte)).toEqual([])
  expect(Object.values(vonB).map((x) => x.angeboten), 'beides wurde ausgegeben').toEqual([true, true])
})
