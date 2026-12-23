/* Fremdprüfung: Was lässt «Abmelden» der ausgelieferten Fassung (fcb5f5c8) ohne Netz zurück?
 * Bau davon mit Platzhalter-Server auf 127.0.0.1:4174, dann: node scripts/fremdpruefung/abmelden-ohne-netz.mjs gueltig|abgelaufen
 * Rot im Protokoll («waitFor») heisst nur, dass die Maske ein anders benanntes Feld hat; es zählt die letzte Zeile je Fall. */
import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/')('playwright')
const b = await chromium.launch(); const USER='00000000-0000-4000-8000-000000000001'
const nur = process.argv[2]; for (const [n, vor] of [['gueltig', 3600], ['abgelaufen', -60]]) for (const art of ['ohne Netz', 'Server 503']) { if (nur !== n) continue
  const c = await b.newContext({ serviceWorkers: 'block', locale: 'en-US' }); await c.route('**/*.supabase.co/**', (r) => art === 'ohne Netz' ? r.abort() : r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{}' })); await c.route('**/fonts.g**', (r) => r.abort())
  const p = await c.newPage(); await p.goto('http://127.0.0.1:4174/third-party-notices.txt')
  await p.evaluate(({ USER, vor }) => {
    const t = Math.floor(Date.now() / 1000) + vor, e = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '')
    const jwt = `${e({ alg: 'HS256', typ: 'JWT' })}.${e({ sub: USER, exp: t, role: 'authenticated' })}.c2ln`
    const l = { 'kydon.locale': 'de', 'kydon.intro': 'off', 'kydon.whatsnew.seen': '9999-12-31', 'kydon.mode': 'demo', 'kydon.account.v1': JSON.stringify({ name: 'P', email: 'p@baseline.test', role: 'athlete', planId: null, createdAt: '2026-01-01T00:00:00.000Z' }), 'kydon.auth': JSON.stringify({ access_token: jwt, refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: t, user: { id: USER, email: 'p@baseline.test', aud: 'authenticated', app_metadata: {}, user_metadata: {} } }) }
    for (const k in l) localStorage.setItem(k, l[k])
  }, { USER, vor })
  await p.goto('http://127.0.0.1:4174/profil', { waitUntil: 'domcontentloaded' }); const t0 = Date.now()
  try { await p.getByRole('button', { name: /^(Abmelden|Sign out|Log out)$/i }).click({ timeout: 15000 }); await p.getByLabel(/^(Passwort|Password)$/).waitFor({ timeout: 45000 }) } catch (e) { console.log(String(e).slice(0, 150), (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300)) }
  console.log(n, art, `${Date.now() - t0} ms`, JSON.stringify(await p.evaluate(() => ({ sitzung: localStorage.getItem('kydon.auth') != null, konto: localStorage.getItem('kydon.account.v1') != null, bestand: localStorage.getItem('kydon.data.v1') != null, besitzer: localStorage.getItem('kydon.sync.user') })))); await c.close()
}
await b.close()
