import { expect, test } from '@playwright/test'
import { pushFunktion } from '../pushFunktion'
import { ausfuehren, sql } from './stack'

/**
 * Die Function `push` gegen den echten Dienst mit seiner Obergrenze, der Versand schreibt nur mit.
 * Braucht zusätzlich REAL_SERVICE_KEY (lokaler Dienstschlüssel) und REAL_API_URL. Räumt ihre Konten wieder weg.
 */
const N = 1300
const API = process.env.REAL_API_URL!
const lauf = () => pushFunktion(fetch, API, process.env.REAL_SERVICE_KEY!)
const zahl = (abfrage: string) => sql<{ n: number }>(`select count(*)::int n from ${abfrage}`)[0].n
const fremd = `email like 'pm-%@pruef.test'`

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => {
  expect(new URL(API).hostname).toBe('127.0.0.1')
  ausfuehren(`delete from auth.users where ${fremd};
    delete from public.push_due; delete from public.push_agenda; delete from public.push_training; delete from public.push_subscriptions;
    insert into auth.users (id, email, aud, role) select gen_random_uuid(), 'pm-' || i || '@pruef.test', 'authenticated', 'authenticated' from generate_series(1, ${N + 1}) i;
    insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, topics)
      select id, 'https://geraet.invalid/' || email, 'x', 'x', array['due','agenda','release','activity','weekly','plan'] from auth.users where ${fremd}`)
})
test.afterAll(() => ausfuehren(`delete from auth.users where ${fremd}`))

for (const [tabelle, spalten, werte] of [['push_due', 'user_id, due_at, sent_for', ''], ['push_agenda', 'user_id, kind, due_at, sent_for', `'competition',`]] as const)
  test(`${tabelle}: ${N} schon Gemeldete, einer ist fällig`, async () => {
    ausfuehren(`insert into public.${tabelle} (${spalten}) select id, ${werte} now() - interval '5 days', now() - interval '5 days' from auth.users where ${fremd} and email <> 'pm-1@pruef.test';
      update public.${tabelle} set sent_for = due_at;
      insert into public.${tabelle} (${spalten}) select id, ${werte} now() - interval '1 minute', null from auth.users where email = 'pm-1@pruef.test'`)
    const p = await lauf()
    expect((await p.ruf('due')).status).toBe(200)
    expect(p.gesendet.map((s) => s.endpoint)).toEqual(['https://geraet.invalid/pm-1@pruef.test'])
    await p.ruf('due')
    expect(p.gesendet.length).toBe(1)
  })

test(`push_due: alle ${N + 1} fällig`, async () => {
  ausfuehren(`update public.push_due d set due_at = now() - (substring(u.email from 'pm-(\\d+)')::int || ' minutes')::interval from auth.users u where u.id = d.user_id`)
  const p = await lauf()
  const seit = Date.now()
  await p.ruf('due')
  console.log(`${N + 1} Meldungen in ${Date.now() - seit} ms, ohne die Zeit des Versands`)
  expect(new Set(p.gesendet.map((s) => s.endpoint)).size).toBe(N + 1)
  expect(p.gesendet.length).toBe(N + 1)
  expect(zahl('public.push_due where sent_for is distinct from due_at')).toBe(0)
})

test(`training: ${N + 1} Erinnerungen, keine geht verloren`, async () => {
  ausfuehren(`insert into public.push_training select id, now() - interval '5 minutes' from auth.users where ${fremd}`)
  const p = await lauf()
  await p.ruf('training')
  expect(new Set(p.gesendet.map((s) => s.endpoint)).size).toBe(N + 1)
  expect(zahl('public.push_training')).toBe(0)
})

for (const [action, mehr] of [['weekly', {}], ['release', { releaseId: '2099-12-31' }], ['broadcast', { title: 'T', body: 'B' }]] as const)
  test(`${action}: ${N + 1} Geräte, jedes genau einmal`, async () => {
    if (action === 'broadcast') ausfuehren(`insert into auth.users (id, email, aud, role) values ('00000000-0000-4000-8000-0000000000ad', 'pm-admin@pruef.test', 'authenticated', 'authenticated') on conflict do nothing`)
    ausfuehren(`delete from public.push_releases where release_id = '2099-12-31'`)
    const p = await lauf()
    expect((await p.ruf(action, mehr)).status).toBe(200)
    expect(new Set(p.gesendet.map((s) => s.endpoint)).size).toBe(N + 1)
    expect(p.gesendet.length).toBe(N + 1)
    ausfuehren(`delete from public.push_releases where release_id = '2099-12-31'`)
  })
