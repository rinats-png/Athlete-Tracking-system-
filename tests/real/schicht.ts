import { expect } from '@playwright/test'
import { hasConsent } from '../../src/domain/health'
import { decryptJson, deriveKey } from '../../src/lib/health/crypto'
import { abgleichen, aktiver, anmelden, geraet, messen, type Geraet } from './geraet'
import { bestandSetzen } from './handgriffe'
import { anfrage, ausfuehren, konto, sql, type Konto } from './stack'

/** Handgriffe an der verschlüsselten Gesundheitsschicht, für `gesundheit.real.ts` und `gesundheit-angriffe.real.ts`. */

/** Offene Geräte; jede Prüfdatei schliesst sie nach dem Fall. */
export const offen: Geraet[] = []
export const neu = async (...args: Parameters<typeof geraet>) => {
  const g = await geraet(...args)
  offen.push(g)
  return g
}

export const zeilen = (k: Konto) => sql<{ entry_id: string; weg: boolean; bytes: number }>(`select entry_id, deleted_at is not null as weg, octet_length(payload) as bytes from public.health_entries where owner_id = '${k.id}' order by updated_at`)
export const lebende = (k: Konto) => zeilen(k).filter((z) => !z.weg).length
export const befunde = async (g: Geraet) => (await aktiver(g)).health.labs.map((l) => l.value).sort((x, y) => x - y)
/** Ob die Einwilligung gilt, nach der Regel der App selbst. «Unklar» heisst nein. */
export const laborErlaubt = async (g: Geraet) => hasConsent((await aktiver(g)).health, 'lab')

export async function gesundheit(g: Geraet) {
  await g.page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await expect(g.page.getByTestId('health-key')).toBeVisible({ timeout: 20_000 })
}

/** Was der Bildschirm zeigt: die Nachfrage zu den Laborwerten und die Laborwerte selbst. Zurückgehaltenes liegt im Bestand, steht hier aber nicht. */
export async function zeigt(g: Geraet) {
  await gesundheit(g)
  await g.page.waitForTimeout(500)
  return { frage: await g.page.getByTestId('consent-open-lab').count(), laborwerte: await g.page.getByTestId('lab-panel').count() }
}
/** «Gilt diese Einwilligung noch?» beantworten. */
export async function antworten(g: Geraet, gilt: boolean) {
  await gesundheit(g)
  await g.page.getByTestId('consent-open-lab').getByTestId(gilt ? 'consent-open-keep' : 'consent-open-drop').click()
  await expect(g.page.getByTestId('consent-open-lab')).toHaveCount(0)
}
/** Die Laborwerte, die auf dem Server mit der Phrase wirklich lesbar sind: lebend, und in gelöscht vermerkten Zeilen. */
export async function serverLabor(k: Konto, phrase: string) {
  const key = (await deriveKey(phrase, sql<{ health_salt: string }>(`select health_salt from public.accounts where id = '${k.id}'`)[0].health_salt))!
  const out = { lebend: [] as number[], vermerkt: [] as number[] }
  for (const z of sql<{ payload: string; weg: boolean }>(`select payload, deleted_at is not null as weg from public.health_entries where owner_id = '${k.id}'`)) {
    const wert = ((await decryptJson(key, z.payload)) as { d?: { value?: unknown } } | null)?.d?.value
    if (typeof wert === 'number') out[z.weg ? 'vermerkt' : 'lebend'].push(wert)
  }
  return { lebend: out.lebend.sort((a, b) => a - b), vermerkt: out.vermerkt.sort((a, b) => a - b) }
}
/** 91 Tage vergehen, nur für dieses Konto; dann räumt der Server mit seiner eigenen Funktion auf. */
export function frist(k: Konto) {
  ausfuehren(`update public.health_entries set deleted_at = now() - interval '91 days' where owner_id = '${k.id}' and deleted_at is not null; update public.athlete_documents set deleted_at = now() - interval '91 days' where owner_id = '${k.id}' and deleted_at is not null; select public.purge_expired()`)
  expect(sql(`select 1 from public.health_entries where owner_id = '${k.id}' and deleted_at is not null union all select 1 from public.athlete_documents where owner_id = '${k.id}' and deleted_at is not null`).length, 'nach der Frist steht kein Löschvermerk mehr').toBe(0)
}

export async function befund(g: Geraet, wert: number, tag: string) {
  await gesundheit(g)
  const feld = g.page.getByTestId('lab-panel')
  await feld.getByRole('button', { name: 'Befund eintragen' }).click()
  await feld.getByLabel('Abnahmetag').fill(tag)
  await feld.getByLabel('Wert', { exact: true }).fill(String(wert))
  await feld.getByRole('button', { name: 'Speichern' }).click()
  await expect.poll(() => befunde(g)).toContain(wert)
}

/** Einen einzelnen Befund über den Papierkorb in seiner Zeile löschen. */
export async function befundLoeschen(g: Geraet, wert: number) {
  await gesundheit(g)
  const feld = g.page.getByTestId('lab-panel')
  const zeile = feld.locator('li li').filter({ hasText: new RegExp(`(^|[^\\d.,])${wert}(,00)?\\s`) })
  if (!(await zeile.first().isVisible())) await feld.locator('li button').first().click()
  await zeile.getByRole('button', { name: 'Löschen' }).click()
  await expect.poll(() => befunde(g)).not.toContain(wert)
}

export async function laborWiderrufen(g: Geraet) {
  await gesundheit(g)
  await g.page.getByTestId('consent-lab').getByRole('button', { name: 'Widerrufen' }).click()
  await g.page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
  await expect.poll(() => laborErlaubt(g)).toBe(false)
}

export async function schluesselAnlegen(g: Geraet): Promise<string> {
  g.netz = true
  await gesundheit(g)
  await g.page.getByRole('button', { name: 'Phrase erzeugen' }).click()
  const phrase = (await g.page.getByTestId('health-phrase').innerText()).trim()
  await g.page.getByLabel('Ich habe die Phrase notiert und verwahrt.').check()
  await g.page.getByRole('button', { name: 'Schlüssel anlegen' }).click()
  await expect(g.page.getByTestId('health-key')).toContainText('Entsperrt', { timeout: 20_000 })
  g.netz = false
  return phrase
}

/** Den Abgleich der Schicht anstossen, wie es der Bildschirm anbietet; entsperrt vorher, wenn nötig. */
export async function schichtAnstossen(g: Geraet, phrase: string) {
  g.netz = true
  await gesundheit(g)
  const feld = g.page.getByTestId('health-key')
  const knopf = feld.getByRole('button', { name: 'Jetzt abgleichen' })
  const eingabe = feld.getByLabel('Phrase')
  await expect(knopf.or(eingabe)).toBeVisible({ timeout: 20_000 })
  if (await eingabe.isVisible()) {
    await eingabe.fill(phrase)
    await feld.getByRole('button', { name: 'Entsperren' }).click()
  }
  await knopf.click()
}
export async function schichtFertig(g: Geraet, geduldMs = 30_000) {
  await expect(g.page.getByTestId('health-key').getByRole('status'), 'der Abgleich der Schicht ist durchgelaufen').toContainText('hochgeladen', { timeout: geduldMs })
  g.netz = false
}
export async function schichtAbgleichen(g: Geraet, phrase: string, geduldMs?: number) {
  await schichtAnstossen(g, phrase)
  await schichtFertig(g, geduldMs)
}
/** Was ein neues Gerät vom Server bekommt: das ist der Stand, den der Server wirklich trägt. */
export async function neuesGeraet(browser: Parameters<typeof geraet>[0], k: Konto, phrase: string, geduldMs?: number) {
  const g = await neu(browser, 'neues Gerät')
  await anmelden(g, k)
  await abgleichen(g)
  await schichtAbgleichen(g, phrase, geduldMs)
  return { befunde: await befunde(g), erlaubt: await laborErlaubt(g) }
}
/** Der Schreibvorgang der Schicht: davor hat das Gerät schon gelesen. */
export const schreibt = (req: { method: () => string }, url: URL) => req.method() === 'POST' && url.pathname.endsWith('/health_entries')

/** Gerät 1 mit zwei Befunden (48 und 52), beide auf dem Server. */
export async function einGeraet(browser: Parameters<typeof geraet>[0], nr: string, options: { uhrMs?: number; vorher?: (g: Geraet) => Promise<void> } = {}) {
  const k = await konto(nr)
  const eins = await neu(browser, 'Gerät 1', { uhrMs: options.uhrMs })
  await options.vorher?.(eins)
  await anmelden(eins, k)
  await bestandSetzen(eins, { profile: { birthDate: '1990-05-01' } })
  await messen(eins, 3000)
  await abgleichen(eins)
  await gesundheit(eins)
  await eins.page.getByTestId('consent-lab').getByRole('button', { name: 'Einwilligen' }).click()
  await befund(eins, 48, '2026-03-02')
  await befund(eins, 52, '2026-06-02')
  const phrase = await schluesselAnlegen(eins)
  await schichtAbgleichen(eins, phrase)
  expect(lebende(k), 'Ausgangslage: Einwilligungen und zwei Befunde auf dem Server').toBe(3)
  return { k, eins, phrase }
}

/** Dazu Gerät 2 mit demselben Stand, danach ohne Netz. */
export async function zweiGeraete(browser: Parameters<typeof geraet>[0], nr: string, options: Parameters<typeof einGeraet>[2] = {}) {
  const { k, eins, phrase } = await einGeraet(browser, nr, options)
  const zwei = await neu(browser, 'Gerät 2')
  await anmelden(zwei, k)
  await abgleichen(zwei)
  await schichtAbgleichen(zwei, phrase)
  expect(await befunde(zwei), 'Ausgangslage: Gerät 2 hat beide').toEqual([48, 52])
  return { k, eins, zwei, phrase }
}

/** Ein Trainer mit eigener Phrase und Schlüsselpaar; `liest` sagt, ob bei ihm ein Befund mit 48 offen steht. */
export async function trainerMitSchluessel(browser: Parameters<typeof geraet>[0], nr: string) {
  const trainer = await konto(nr, 'coach')
  const t = await neu(browser, 'Trainer')
  await anmelden(t, trainer)
  await bestandSetzen(t, { profile: { birthDate: '1985-05-01' } })
  const phrase = await schluesselAnlegen(t)
  const liest = async () => {
    t.netz = true
    await t.page.goto('/freigaben', { waitUntil: 'domcontentloaded' })
    await expect(t.page.getByTestId('shared-empty').or(t.page.getByTestId('shared-lab'))).toBeVisible({ timeout: 20_000 })
    return (await t.page.getByTestId('shared-lab').count()) ? (await t.page.getByTestId('shared-lab').innerText()).includes('48') : false
  }
  // Das Schlüsselpaar entsteht beim ersten Öffnen.
  expect(await liest(), 'Ausgangslage: nichts freigegeben').toBe(false)
  return { trainer, t, liest, phrase }
}

/** Trainer und Athlet aktiv verknüpfen; gibt die Kennung des Athleten auf dem Server zurück. */
export async function verknuepfen(trainer: Konto, k: Konto): Promise<string> {
  const aid = sql<{ id: string }>(`select id from public.athletes where user_id = '${k.id}'`)[0].id
  // Die Einladung legt im Betrieb der Server an; anfragen und zustimmen laufen über die Konten.
  ausfuehren(`insert into public.athlete_invitations (athlete_id, coach_id, email, token_hash) values ('${aid}', '${trainer.id}', 'x@pruef.test', 'pruef-${aid}')`)
  expect((await anfrage(trainer.token, 'POST', '/rest/v1/coach_athlete_links', { coach_id: trainer.id, athlete_id: aid, status: 'pending', can_edit: false })).status).toBe(201)
  await anfrage(k.token, 'PATCH', `/rest/v1/coach_athlete_links?coach_id=eq.${trainer.id}&athlete_id=eq.${aid}`, { status: 'active' })
  expect(sql(`select 1 from public.coach_athlete_links where coach_id = '${trainer.id}' and athlete_id = '${aid}' and status = 'active'`).length, 'Ausgangslage: verknüpft').toBe(1)
  return aid
}
