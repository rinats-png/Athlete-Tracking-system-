import { readFileSync } from 'node:fs'; const STORE = readFileSync('store.json', 'utf8').trim()
import { chromium } from '/home/user/Athlete-Tracking-system-/node_modules/playwright/index.mjs'
const B = 'http://127.0.0.1:54390', KEY = process.env.REAL_ANON_KEY, APP = 'http://127.0.0.1:4823'
const ruf = async (m, p, tok, body) => { const r = await fetch(B + p, { method: m, headers: { apikey: KEY, authorization: `Bearer ${tok ?? KEY}`, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); return [r.status, await r.json().catch(() => null)] }
const D = 'POST /functions/v1/delete-account'
const F = { 'Erfolg': [{ stand: 'neu' }], 'heutige Function (nur alte Köpfe)': [{ stand: 'alt' }], 'Konto anderswo schon gelöscht (401)': [{ stand: 'neu' }, 'weg'], 'Abo, Stripe gestört (502)': [{ stand: 'neu', stripe: 500 }, 'abo'], 'Abo, Schlüssel fehlt (500)': [{ stand: 'ohne' }, 'abo'], 'Fachdaten gestört (500 delete_failed)': [{ stand: 'neu', delete_account_data: 500 }], 'Eintrag gestört (500 auth_delete_failed)': [{ stand: 'neu', 'DELETE /auth/v1/admin/users': 500 }], 'gelöscht, Antwort verloren': [{ stand: 'neu', ['danach ' + D]: 1 }] }
import { execFileSync } from 'node:child_process'; const sql = (q) => execFileSync('docker', ['exec', '-i', 'gp_db', 'psql', '-U', 'postgres', '-Atq'], { input: q }).toString().trim()
const br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' }); let n = 0
for (const [name, [stoer, dazu]] of Object.entries(F)) {
  await ruf('POST', '/__setze', null, { stoer: { stand: 'neu' }, abos: { sub_x: 'active' } }); const email = `a${Date.now()}${n++}@pruef.test`
  const [, b] = await ruf('POST', '/auth/v1/signup', null, { email, password: 'Pruef-123456-x', data: { display_name: 'P', role: 'athlete', plan_id: '' } })
  await ruf('POST', '/rest/v1/athlete_documents', b.access_token, { owner_id: b.user.id, athlete_id: 'a1', schema_version: 42, document: { x: 1 } })
  if (dazu === 'abo') sql(`insert into public.entitlements (user_id,product,status,stripe_subscription_id) values ('${b.user.id}','athlete_plus','active','sub_x')`)
  const c = await br.newContext({ ignoreHTTPSErrors: true, baseURL: APP, serviceWorkers: 'block', locale: 'de-DE', reducedMotion: 'reduce' }), p = await c.newPage(); const netz = []
  p.on('requestfailed', (r) => r.url().includes('delete-account') && netz.push(`${r.method()} ${r.failure()?.errorText}`)); p.on('response', (r) => r.url().includes('delete-account') && netz.push(`${r.request().method()} ${r.status()}`))
  await p.goto('/icon-192.png'); await p.evaluate((st) => { localStorage.setItem('kydon.data.v1', st); for (const [k, v] of Object.entries({ 'kydon.intro': 'off', 'kydon.whatsnew.seen': '9999-12-31', 'kydon.mode': 'own', 'kydon.locale': 'de', 'kydon.analytics.consent.v1': '{"state":"denied","at":"2026-01-01T00:00:00.000Z"}' })) localStorage.setItem(k, v) }, STORE)
  await p.goto('/'); await p.waitForTimeout(2500); await p.locator('input[type=email]').fill(email); await p.locator('input[type=password]').fill('Pruef-123456-x'); await p.locator('form button[type=submit]').click(); await p.locator('input[type=password]').waitFor({ state: 'detached', timeout: 20000 })
  await p.goto('/profil'); await p.waitForTimeout(1500); const los = p.getByRole('button', { name: /leerem Bestand/i }); if (await los.count()) { await los.first().click(); await p.waitForTimeout(1500) } if (!(await p.getByTestId('delete-account').count())) { await p.goto('/profil'); await p.waitForTimeout(2000) }
  if (dazu === 'weg') await ruf('POST', '/functions/v1/delete-account', b.access_token)
  await ruf('POST', '/__setze', null, { stoer, abos: { sub_x: 'active' } })
  const klick = async () => { await p.getByTestId('delete-account-confirm').click(); await p.waitForTimeout(3500); const f = p.getByRole('alertdialog').getByRole('alert'); return (await f.count()) ? await f.innerText() : `(keine Meldung, Seite ${new URL(p.url()).pathname}, Anmeldefeld ${await p.locator('input[type=password]').count()}, Bestand ${await p.evaluate(() => localStorage.getItem('kydon.data.v1') ? 'da' : 'leer')})` }
  await p.getByTestId('delete-account').click(); const erst = await klick()
  const db = sql(`select 'Konto '||exists(select 1 from auth.users where id='${b.user.id}')||', Dokumente '||(select count(*) from public.athlete_documents where owner_id='${b.user.id}')`)
  let zweit = ''; if (await p.getByTestId('delete-account-confirm').count()) { await ruf('POST', '/__setze', null, { stoer: { stand: 'neu' }, abos: { sub_x: 'active' } }); zweit = await klick() }
  console.log(`## ${name}\n   Netz: ${netz.join(', ')}\n   App: ${erst}\n   Server: ${db}${zweit ? `\n   zweiter Anlauf ohne Störung: ${zweit}` : ''}`); await c.close()
}
await br.close(); await ruf('POST', '/__setze', null, { stoer: { stand: 'neu' }, abos: {} })
