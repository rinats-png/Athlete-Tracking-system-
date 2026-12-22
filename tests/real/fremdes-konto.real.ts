import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { materializePlan } from '../../src/domain/library'
import type { LibraryExercise, PlanWeek, ProgramIndex } from '../../src/domain/libraryTypes'
import { AI_CONSENT_VERSION } from '../../supabase/functions/_shared/phrase'
import { abgleichen, abmelden, anmelden, bestand, geraet, type Geraet } from './geraet'
import { nachgleichen } from './handgriffe'
import { ausfuehren, festhalten, konto, sql } from './stack'

/**
 * Zwei Konten nacheinander auf einem Gerät: was A dort hinterlässt, darf nicht
 * unter dem Konto B auf den Server gehen. Hier die beiden Wege neben dem
 * Abgleich des Bestands: das Kalender-Abo und der wartende KI-Widerruf.
 */

const offen: Geraet[] = []
test.afterEach(async () => {
  for (const g of offen.splice(0)) await g.context.close()
})

const lib = new URL('../../src/data/library/', import.meta.url)
const lesen = <T>(name: string) => JSON.parse(readFileSync(new URL(name, lib), 'utf8')) as T
const PLAN = 'pruefplan-von-a'

function block() {
  const index = lesen<ProgramIndex>('programIndex.json')
  const plan = index.plans.find((x) => x.plan_id === 'PLN_STR_BASE_8W')!
  const heute = new Date()
  const montag = new Date(Date.UTC(heute.getFullYear(), heute.getMonth(), heute.getDate() - ((heute.getDay() + 6) % 7))).toISOString().slice(0, 10)
  return materializePlan(plan, lesen<PlanWeek[]>(`plans/${plan.plan_id}.json`), index, lesen<LibraryExercise[]>('exerciseRegistry.json'), { id: PLAN, startDay: montag, now: heute.toISOString(), disciplineId: null })
}

/** Ein bestehendes Abo, wie von einem anderen Gerät eingeschaltet. Über die Oberfläche geht es hier nicht: die Adresse des Abos verlangt https. */
const aboAnlegen = (id: string) =>
  ausfuehren(`insert into public.calendar_feeds (user_id, token_hash, ics) values ('${id}', '${createHash('sha256').update(id).digest('hex')}', E'BEGIN:VCALENDAR\\r\\nX-PRUEFUNG:unberuehrt\\r\\nEND:VCALENDAR')`)
const abo = (id: string) => {
  const ics = sql<{ ics: string }>(`select ics from public.calendar_feeds where user_id = '${id}'`)[0].ics
  return { termineVonA: ics.split(PLAN).length - 1, unberuehrt: ics.includes('X-PRUEFUNG:unberuehrt') }
}

/** Den Plankalender zweimal öffnen (nachsehen, dann nachführen) und die Ruhezeit der App-Hülle abwarten. */
async function kalenderOeffnen(g: Geraet) {
  g.netz = true
  for (let i = 0; i < 2; i++) {
    await g.page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await expect(g.page.getByTestId('cal-feed')).toBeVisible({ timeout: 20_000 })
    await g.page.waitForTimeout(4_000)
  }
  await g.page.waitForTimeout(18_000)
}

// Mit eigenem Abo merkt sich das Gerät dieses und schlägt für B gar nicht erst nach; ohne schon.
for (const mitAbo of [true, false]) test(`FP1 Trainingsplan von A auf dem Gerät (A ${mitAbo ? 'mit' : 'ohne'} Abo), dann meldet sich B mit eigenem Kalender-Abo an: der Plan geht nicht in das Abo von B`, async ({ browser }) => {
  const [a, b] = [await konto('fp1a'), await konto('fp1b')]
  if (mitAbo) aboAnlegen(a.id)
  aboAnlegen(b.id)
  const g = await geraet(browser, 'Gerät')
  offen.push(g)
  await anmelden(g, a)
  g.netz = false
  await g.page.goto('/icon-192.png')
  await g.page.evaluate((plan) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    d.athletes[0].trainingBlocks = [plan]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, block())
  await abgleichen(g)
  await kalenderOeffnen(g)
  if (mitAbo) expect(abo(a.id).termineVonA, 'Ausgangslage: das Abo von A trägt den Plan').toBeGreaterThan(0)

  await abmelden(g)
  await anmelden(g, b)
  await kalenderOeffnen(g)
  const ende = {
    a: mitAbo ? abo(a.id) : null,
    b: abo(b.id),
    planAufDemGeraet: (await bestand(g)).athletes.flatMap((x) => x.trainingBlocks.map((p) => p.id)),
    gemerkt: await g.page.evaluate(() => (JSON.parse(localStorage.getItem('kydon.calendarFeed.v1') ?? '{}').active?.userId ?? null) as string | null).then((id) => (id === a.id ? 'A' : id === b.id ? 'B' : id)),
  }
  festhalten(`fp1-${mitAbo ? 'mit' : 'ohne'}`, ende)
  expect.soft(ende.b, 'im Abo von B steht nichts von A, auch kein geleerter Kalender').toEqual({ termineVonA: 0, unberuehrt: true })
  if (ende.a) expect.soft(ende.a.termineVonA, 'das Abo von A bleibt, wie es war').toBeGreaterThan(0)
})

test('FP2 A widerruft die KI-Einwilligung ohne Netz und meldet sich ab, dann B an: nur die Einwilligung von A wird widerrufen', async ({ browser }) => {
  const [a, b] = [await konto('fp2a'), await konto('fp2b')]
  ausfuehren(`insert into public.ai_consents (user_id, version, age_confirmed) values ('${a.id}', '${AI_CONSENT_VERSION}', true), ('${b.id}', '${AI_CONSENT_VERSION}', true)`)
  const widerrufen = (id: string) => sql<{ weg: boolean }>(`select withdrawn_at is not null as weg from public.ai_consents where user_id = '${id}'`)[0].weg
  const g = await geraet(browser, 'Gerät')
  offen.push(g)
  await anmelden(g, a)
  await abgleichen(g)
  await g.page.evaluate((version) => localStorage.setItem('kydon.ai.consent.v1', JSON.stringify({ state: 'granted', version, at: new Date().toISOString(), serverPending: false })), AI_CONSENT_VERSION)
  g.netz = false
  await g.page.goto('/profil', { waitUntil: 'domcontentloaded' })
  await g.page.getByTestId('ai-withdraw').click()
  await expect(g.page.getByTestId('ai-ask')).toBeVisible()
  await g.page.getByRole('button', { name: 'Abmelden', exact: true }).click()
  await expect(g.page.locator('input[type=password]'), 'Abmelden gelingt ohne Netz').toBeVisible({ timeout: 40_000 })
  expect([widerrufen(a.id), widerrufen(b.id)], 'Ausgangslage: der Widerruf wartet').toEqual([false, false])

  await anmelden(g, b)
  await nachgleichen(g)
  const beiB = { a: widerrufen(a.id), b: widerrufen(b.id), anzeige: await g.page.getByTestId('ai-setting-state').innerText() }
  await abmelden(g)
  await anmelden(g, a)
  await nachgleichen(g)
  const ende = { a: widerrufen(a.id), b: widerrufen(b.id) }
  festhalten('fp2', { beiB, ende })
  expect.soft(beiB.b, 'B hat nicht widerrufen').toBe(false)
  expect.soft(ende, 'widerrufen hat allein A, und das steht auf dem Server').toEqual({ a: true, b: false })
})
