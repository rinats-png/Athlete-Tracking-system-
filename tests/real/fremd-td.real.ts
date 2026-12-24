import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { SENSITIVE_CONSENT_VERSION } from '../../src/lib/sensitiveConsent'
import { abgleichen, abmelden, aktiver, anmelden, befinden, bestand, einwilligen, entscheiden, geraet, geraetKurz, gesundheitImSpeicher, koerper, konflikte, korrigieren, loeschen, messen, ruhe, syncStand, tagebuch, tagebuchKennung, uhrStellen, ungesendet, werte, widerrufen, type Geraet, type Wahl } from './geraet'
import { nachgleichen } from './handgriffe'
import { anfrage, ausfuehren, dbKurz, dokumente, festhalten, konto, reihen, rpc, sql, zaehler, type Konto } from './stack'

/**
 * Die 16 Abgleichsszenarien aus docs/audit/supabase-lokal.md und sechs weitere
 * (17–22: Einwilligung, Beitritt mit offenen Löschungen, grosse Bestände,
 * Ab- und Anmelden) gegen einen echten lokalen Supabase-Stack. Erwartet wird, was der Nutzer entschieden hat
 * (ENTSCHEIDUNGEN.md, N8): nur anderswo Geändertes kommt von selbst, Unabhängiges
 * bleibt beidseitig, Konkurrierendes wird gegenübergestellt, nichts geht still
 * verloren. Geprüft werden je Fall die Gerätestände UND die Datenbankzeilen.
 *
 * Aufruf: siehe docs/sprint/ABGLEICH-REAL.md.
 */

const TAG = 86_400_000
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

/** Teaminhaber mit Teamstufe, einer Messung und einem Einladungscode. */
async function teamGruenden(browser: Parameters<typeof geraet>[0], nr: string, vorher: (a: Geraet) => Promise<void> = async () => {}) {
  const inhaber = await konto(`${nr}t`, 'coach')
  // Freischaltungen schreibt nur der Server (Regel 5): hier per SQL gesät.
  ausfuehren(`insert into public.entitlements (user_id, product, status, source, started_at) values ('${inhaber.id}', 'coach_team', 'active', 'pruefung', now())`)
  const a = await neu(browser, 'Inhaber')
  await anmelden(a, inhaber)
  a.netz = false
  await messen(a, 3000)
  await vorher(a)
  await abgleichen(a)
  expect((await rpc(inhaber.token, 'create_team', { p_name: 'Pruefteam' })).status).toBeLessThan(300)
  return { inhaber, a, code: (await rpc(inhaber.token, 'create_team_invite')).body as string }
}
const imTeam = (trainer: Konto) => sql(`select 1 from public.team_members where user_id = '${trainer.id}'`).length

/** Dazu ein Trainer mit leerem Gerät, der über den Code beitritt. */
async function team(browser: Parameters<typeof geraet>[0], nr: string, vorher?: (a: Geraet) => Promise<void>) {
  const { inhaber, a, code } = await teamGruenden(browser, nr, vorher)
  const trainer = await konto(`${nr}c`, 'coach')
  const c = await neu(browser, 'Trainer')
  await anmelden(c, trainer)
  await c.page.goto(`/team/beitreten#${code}`, { waitUntil: 'domcontentloaded' })
  // Das Gerät ist leer: nach dem Mitnehmen eigener Athleten wird deshalb nicht gefragt.
  await c.page.getByRole('button', { name: 'Beitreten', exact: true }).click()
  await expect.poll(() => imTeam(trainer), { timeout: 30_000, message: 'Mitglied im Team' }).toBe(1)
  const bestaetigt = await expect(c.page.getByTestId('team-joined')).toBeVisible().then(() => true, () => false)
  const danach = (await c.page.locator('main').innerText()).slice(-600)
  await ruhe(c)
  await abgleichen(c)
  expect(await werte(c), 'der Teambestand ist da').toEqual([3000])
  return { inhaber, trainer, a, c, beitritt: { bestaetigt, danach } }
}


const BASIS = 'kydon.sync.base.v1'
const heute = (g: Geraet, n = 0) => g.page.evaluate((m) => { const d = new Date(); d.setDate(d.getDate() - m); return d.toISOString().slice(0, 10) }, n)
const oben = (owner: string) => JSON.stringify(reihen(owner).map((r) => r.payload))
const SCHLAF = /7\.25/

for (const [wie, listen] of [['Stand verloren', false], ['wie nach dem Umstieg: kein Stand, keine Listen', true]] as const)
  for (const antwort of ['server', 'local'] as const)
    test(`TD echt: Inhaber widerruft, Gerät der Trainerin ${wie}, Antwort ${antwort}`, async ({ browser }) => {
      const { inhaber, a, c } = await team(browser, 'td', async (g) => { await einwilligen(g); await tagebuch(g, { gewicht: 75 }, 1); await befinden(g, { schlaf: 7.25 }, 1) })
      await einwilligen(c)
      await abgleichen(c)
      expect((await aktiver(c)).diary.map((d) => d.sleepHours)).toEqual([7.25])
      expect(oben(inhaber.id)).toMatch(SCHLAF)
      await widerrufen(a)
      await nachgleichen(a)
      expect(oben(inhaber.id), 'Ausgangslage: geräumt').not.toMatch(SCHLAF)
      await c.page.goto('/icon-192.png')
      await c.page.evaluate(([k, l]) => {
        localStorage.removeItem(k as string)
        if (!l) return
        const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
        for (const x of d.athletes) delete x.tage
        localStorage.setItem('kydon.data.v1', JSON.stringify(d))
      }, [BASIS, listen] as const)
      for (let i = 0; i < 2; i++) { await nachgleichen(c); expect(oben(inhaber.id), 'im Konto').not.toMatch(SCHLAF) }
      const fragen = (await konflikte(c)).map((x) => [x.area, x.fields])
      const hier = (await aktiver(c)).diary.map((d) => d.sleepHours)
      expect([fragen, hier]).toEqual([[['diary', ['sleepHours']]], [7.25]])
      expect(oben(inhaber.id)).not.toContain('"~?')
      await c.page.goto('/profil', { waitUntil: 'domcontentloaded' })
      await entscheiden(c, antwort)
      for (const g of [c, a, c]) await nachgleichen(g)
      festhalten(`td-${listen}-${antwort}`, { db: dbKurz(inhaber.id), oben: reihen(inhaber.id) })
      expect([SCHLAF.test(oben(inhaber.id)), (await aktiver(c)).diary.map((d) => d.sleepHours), (await konflikte(c)).length]).toEqual(antwort === 'server' ? [false, [null], 0] : [true, [7.25], 0])
      expect((await aktiver(a)).diary.map((d) => d.sleepHours), 'beim Inhaber bleibt sein Wert').toEqual([7.25])
    })
