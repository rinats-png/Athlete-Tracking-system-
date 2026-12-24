import { expect, test, type Page } from '@playwright/test'
import { openDemo, PLAN_OFF_REASON, PLAN_ON } from './helpers'

/**
 * Fremdprüfung TRF-1: Der Bildschirm ist älter als der Server. Auf einem anderen
 * Gerät wurde inzwischen eine Freigabe widerrufen; hier wird eine ANDERE berührt.
 * Eine Freigabe entsteht nur durch eigene Handlung: Die widerrufene darf dabei
 * nicht wieder angehen. Der Server ist nachgebaut und rechnet wie die Migration.
 */
const AID = '11111111-2222-4333-8444-555555555555'
const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'pruef@baseline.test' }
type Zeile = { share_done: boolean; share_results: boolean; share_hr: boolean; share_details: boolean; share_details_confirmed_at: string | null }

async function server(page: Page, start: Zeile) {
  const z: Zeile = { ...start }
  await page.addInitScript((u) => {
    localStorage.setItem('kydon.auth', JSON.stringify({ access_token: 'stub', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'stub', user: u }))
  }, USER)
  let rufe = 0
  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    const json = (b: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) })
    if (url.includes('/auth/v1/user')) return json(USER)
    const rpc = /\/rpc\/(\w+)/.exec(url)?.[1]
    const p = JSON.parse(route.request().postData() || '{}')
    const grund = () => {
      const an = p.p_done ?? z.share_done
      Object.assign(z, { share_done: an, share_results: an && (p.p_results ?? z.share_results), share_hr: an && (p.p_hr ?? z.share_hr) })
      if (!an) saetze(false)
    }
    const saetze = (an: boolean) => Object.assign(z, { share_details: an, share_details_confirmed_at: an ? new Date().toISOString() : null })
    if (rpc?.startsWith('set_')) {
      rufe++
      if (rpc === 'set_plan_assignment_details') saetze(p.p_on)
      else {
        grund()
        if (rpc === 'set_plan_shares' && p.p_details !== null) saetze(z.share_done && p.p_details)
      }
      return json(true)
    }
    if (rpc) return json(true)
    if (url.includes('/rest/v1/plan_assignments')) return json(url.includes('status=in.') ? [{ id: AID, athlete_id: 'ath-1', name: 'Vom Trainer', status: 'accepted', created_at: '2026-10-05T08:00:00Z', payload: {}, ...z }] : [])
    return json([])
  })
  await openDemo(page)
  await page.evaluate((id) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const now = new Date().toISOString()
    d.athletes[0].trainingBlocks = [{ id: 'x', name: 'Vom Trainer', family: null, disciplineId: null, phase: 'BUILD', startDay: '2026-10-05', weeks: 4, retestMetrics: [], templateId: null, assignmentId: id, eventDay: null, sessions: [], completions: [], status: 'active', createdAt: now, updatedAt: now }]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, AID)
  await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
  await expect(page.getByTestId('share-done')).toBeChecked()
  return { z, rufe: () => rufe }
}
const AN: Zeile = { share_done: true, share_results: true, share_hr: true, share_details: true, share_details_confirmed_at: '2026-12-01T08:00:00Z' }
const AUS = { hr: { share_hr: false }, details: { share_details: false, share_details_confirmed_at: null }, results: { share_results: false } } as const

test.describe('Fremdprüfung TRF-1: anderswo widerrufen, hier etwas anderes berührt', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  for (const [weg, klick] of [['hr', 'details'], ['details', 'results'], ['hr', 'results'], ['results', 'details']] as const)
    test(`«${weg}» anderswo widerrufen, hier «${klick}» ausgeschaltet: «${weg}» bleibt aus`, async ({ page }) => {
      const { z, rufe } = await server(page, AN)
      await expect(page.getByTestId(`share-${weg}`)).toBeChecked()
      Object.assign(z, AUS[weg])
      await page.getByTestId(`share-${klick}`).click()
      await expect.poll(rufe).toBeGreaterThan(0)
      await expect(page.getByTestId(`share-${klick}`)).not.toBeChecked()
      expect(z[`share_${weg}`]).toBe(false)
    })
})
