import { expect, test, type Page } from '@playwright/test'
import { grantConsent, withdrawConsent } from '../src/domain/health'
import { addOwnSession, createOwnBlock } from '../src/domain/trainingBlock'
import type { StoredTrainingBlock } from '../src/lib/store/localStore'
import { SENSITIVE_CONSENT_VERSION } from '../src/lib/sensitiveConsent'
import { openGuest, readDict } from './helpers'
import { FakeServer, athlete, device, doc, filledStore, syncRun, syncState } from './syncServer'

/**
 * Einwilligung «Symptome» und Steigerung: mit dem Widerruf gehen gemerkte
 * Beschwerden (`lib/pendingReports.ts`) samt ihrer Sperre, und das steht vorher
 * da. Ohne Einwilligung sagt jede Steigerung, dass KYDON nichts weiss; von
 * selbst ändert sich der Plan nie.
 */
type Any = any // eslint-disable-line @typescript-eslint/no-explicit-any
const STORE = 'kydon.data.v1'
const REPORTS = 'kydon.workout.reports.v1'
const USER = '00000000-0000-4000-8000-000000000001'
const AT = '2026-12-01T08:00:00.000Z'
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

function block(pain: boolean | 'both' = false): StoredTrainingBlock {
  const now = `${day(-20)}T08:00:00.000Z`
  const r = addOwnSession(createOwnBlock({ id: 'b-eigen', name: 'Eigenplan', family: null, disciplineId: null, phase: 'BUILD', weeks: 6, startDay: day(-14), now }), { id: 's-heute', day: 1, intent: 'MAX_STRENGTH', title: 'Krafttag', note: '', minutes: 60, weekFrom: 1, weekTo: null, highIntensity: false }, now)
  if (!r.ok) throw new Error(r.error)
  const easy = (n: number, hurts: boolean) => ({ sessionId: 's-heute', day: day(n), durationMin: 45, rpe: 5, diarySessionId: null, avgHr: null, maxHr: null, feedback: 1, pain: hurts, planDay: null, sets: [], swaps: [] })
  return { ...r.block, completions: [easy(-6, pain !== false), easy(-3, pain === 'both')], sessions: [{ ...r.block.sessions[0], blocks: [{ type: 'exercise' as const, exerciseKey: null, name: 'Kreuzheben', sets: 3, reps: 5, load: '100 kg' }] }] } as StoredTrainingBlock
}
const read = (page: Page, key: string): Promise<Any> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key)

async function seed(page: Page, opts: { consent: 'granted' | 'withdrawn' | 'missing'; reports?: boolean; savedPain?: boolean | 'both' }) {
  await openGuest(page)
  const s = await read(page, STORE)
  const a = s.athletes.find((x: Any) => x.id === s.activeAthleteId)
  a.trainingBlocks = [block(opts.savedPain)]
  if (opts.consent !== 'missing') a.health = grantConsent(a.health, 'symptoms', AT)
  if (opts.consent === 'withdrawn') a.health = withdrawConsent(a.health, 'symptoms', AT)
  const report = { id: 'r1', athleteId: a.id, owner: USER, sessionId: 's-heute', blockId: 'b-eigen', slot: day(0), day: day(0), at: new Date(Date.now() - 60_000).toISOString(), title: 'Krafttag', pain: true, feedback: null, minutes: 20, sets: [], swaps: [], workoutId: null, ask: true }
  await page.evaluate(([k, v, r, w]) => {
    localStorage.setItem(k, v)
    if (w) localStorage.setItem(r, w)
  }, [STORE, JSON.stringify(s), REPORTS, opts.reports ? JSON.stringify([report]) : ''] as const)
}
const openWithdrawal = async (page: Page) => {
  await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('consent-symptoms').getByRole('button', { name: 'Widerrufen' }).click()
  await expect(page.getByTestId('consent-symptoms').getByRole('alert')).toBeVisible()
}
const plus10 = async (page: Page) => {
  await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
  await page.getByTestId('own-adjust-10').click()
  await expect(page.getByTestId('own-adjust-preview')).toBeVisible()
}

test.describe('Widerruf «Symptome»', () => {
  test('sagt vorher, dass die Pause endet; danach sind die gemerkten Beschwerden samt Sperre weg', async ({ page }) => {
    await seed(page, { consent: 'granted', reports: true })
    await plus10(page)
    await expect(page.getByTestId('own-adjust-blocked')).toBeVisible()
    await openWithdrawal(page)
    await expect(page.getByTestId('consent-ends-pause')).toHaveText('Damit endet auch eine Pause der Steigerung wegen Beschwerden.')
    await page.getByRole('button', { name: 'Widerrufen und löschen' }).click()
    await expect.poll(() => read(page, REPORTS)).toBeNull()
    await plus10(page)
    await expect(page.getByTestId('own-adjust-blocked')).toHaveCount(0)
    await expect(page.getByTestId('pain-no-consent')).toBeVisible()
  })

  test('ohne Pause steht der Satz nicht da', async ({ page }) => {
    await seed(page, { consent: 'granted' })
    await openWithdrawal(page)
    await expect(page.getByTestId('consent-ends-pause')).toHaveCount(0)
  })

  test('hält eine im Plan gespeicherte Meldung die Pause, verspricht er ihr Ende nicht', async ({ page }) => {
    await seed(page, { consent: 'granted', reports: true, savedPain: true })
    await openWithdrawal(page)
    await expect(page.getByTestId('consent-ends-pause')).toHaveCount(0)
    await expect(page.getByTestId('consent-keeps-pause')).toHaveText('Bleiben sie stehen, pausieren sie die Steigerung noch bis zu 14 Tage.')
  })
})

test.describe('Angekreuzte Beschwerden an erledigten Einheiten', () => {
  const pains = async (page: Page) => (await read(page, STORE)).athletes[0].trainingBlocks[0].completions.map((c: Any) => c.pain)
  const confirm = (page: Page) => page.getByRole('button', { name: 'Widerrufen und löschen' }).click()

  test('gibt es keine, wird nicht gefragt', async ({ page }) => {
    await seed(page, { consent: 'granted', reports: true })
    await openWithdrawal(page)
    await expect(page.getByTestId('consent-unit-pain')).toHaveCount(0)
    await expect(page.getByTestId('consent-keeps-pause')).toHaveCount(0)
  })

  test('nicht vorausgewählt; ohne Haken bleiben sie und sperren weiter', async ({ page }) => {
    await seed(page, { consent: 'granted', savedPain: true })
    await openWithdrawal(page)
    const ask = page.getByTestId('consent-unit-pain')
    await expect(ask).toHaveText('An einer erledigten Einheit hast du Beschwerden angekreuzt. Die Angabe gehört zur Einheit und bleibt auf diesem Gerät. Auch löschen?')
    await expect(ask.getByRole('checkbox')).not.toBeChecked()
    await confirm(page)
    await expect.poll(async () => (await read(page, STORE)).athletes[0].health.consents.length).toBeGreaterThan(0)
    expect(await pains(page)).toEqual([true, false])
    await plus10(page)
    await expect(page.getByTestId('own-adjust-blocked')).toBeVisible()
  })

  test('mit Haken geht nur die Angabe, die Einheiten bleiben, und die Pause endet', async ({ page }) => {
    await seed(page, { consent: 'granted', reports: true, savedPain: 'both' })
    const before = (await read(page, STORE)).athletes[0].trainingBlocks[0].completions
    await openWithdrawal(page)
    await expect(page.getByTestId('consent-unit-pain')).toHaveText('An 2 erledigten Einheiten hast du Beschwerden angekreuzt. Sie gehören zur Einheit und bleiben auf diesem Gerät. Auch löschen?')
    await page.getByTestId('consent-unit-pain').getByRole('checkbox').check()
    await expect(page.getByTestId('consent-keeps-pause')).toHaveCount(0)
    await expect(page.getByTestId('consent-ends-pause')).toBeVisible()
    await confirm(page)
    await expect.poll(() => pains(page)).toEqual([false, false])
    expect((await read(page, STORE)).athletes[0].trainingBlocks[0].completions).toEqual(before.map((c: Any) => ({ ...c, pain: false })))
    await plus10(page)
    await expect(page.getByTestId('own-adjust-blocked')).toHaveCount(0)
  })

  test('mit Haken geht die Angabe auch aus dem Stand vor einer Wiederherstellung', async ({ page }) => {
    await seed(page, { consent: 'granted', savedPain: true })
    await page.goto('/gesundheit', { waitUntil: 'domcontentloaded' })
    await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).some((d) => d.name === 'kydon'))).toBe(true)
    const copy = (put: Any) => page.evaluate(async (before) => {
      const db = await new Promise<IDBDatabase>((done) => { const o = indexedDB.open('kydon'); o.onsuccess = () => done(o.result) })
      const s = db.transaction('snapshots', 'readwrite').objectStore('snapshots')
      const r = before ? s.put({ at: '2026-12-02', before, applied: [] }, 'restore:2026-12-02') : s.get('restore:2026-12-02')
      const value = await new Promise<Any>((done) => { r.onsuccess = () => done(r.result) })
      db.close()
      return before ? null : value.before.athletes[0].trainingBlocks[0].completions.map((c: Any) => c.pain)
    }, put)
    await copy(await read(page, STORE))
    expect(await copy(null)).toEqual([true, false])
    await page.getByTestId('consent-symptoms').getByRole('button', { name: 'Widerrufen' }).click()
    await page.getByTestId('consent-unit-pain').getByRole('checkbox').check()
    await confirm(page)
    await expect.poll(() => copy(null)).toEqual([false, false])
  })

  // Lesen dürfen den Bestand nur das Konto selbst und die Trainer seines Teams (`can_use_pool`); ein verbundener
  // Trainer bekommt die Angabe nirgends (`assignSync.ts`, `checkinShare.ts`).
  for (const [name, team] of [['Konto allein', false], ['Konto mit Team', true]] as const) {
    test(`mit Abgleich steht da, dass sie auch im Konto bleiben: ${name}`, async ({ page }) => {
      await seed(page, { consent: 'granted', savedPain: 'both' })
      await page.evaluate(([version, team]) => {
        const { id } = JSON.parse(localStorage.getItem('kydon.auth')!).user
        localStorage.setItem(`kydon.sensitive.consent.v1:${id}`, JSON.stringify({ state: 'granted', kind: 'self', pending: false, ageConfirmed: true, email: null, at: '2026-12-01T08:00:00.000Z', version }))
        // Ein Team hat nur, wer als Trainer arbeitet.
        if (team) localStorage.setItem('kydon.account.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('kydon.account.v1')!), role: 'coach' }))
        if (team) localStorage.setItem('kydon.coachStatus.v1', JSON.stringify({ checkedAt: new Date().toISOString(), raw: { pool_owner: id, is_owner: true, product: 'coach_team', limit: 30, seats: 3, team: { id: 't', name: 'Team', role: 'owner', members: [{ user_id: id, role: 'owner', name: 'A' }, { user_id: 'x', role: 'coach', name: 'B' }] } } }))
      }, [SENSITIVE_CONSENT_VERSION, team] as const)
      await openWithdrawal(page)
      await expect(page.getByTestId('consent-unit-pain')).toHaveText('An 2 erledigten Einheiten hast du Beschwerden angekreuzt. Sie gehören zur Einheit und bleiben gespeichert, auf diesem Gerät und in deinem Konto. Auch löschen?')
      const seen = page.getByTestId('consent-pain-team')
      if (!team) return expect(seen).toHaveCount(0)
      await expect(seen).toHaveText('Die Trainer deines Teams sehen sie weiter.')
      await page.getByTestId('consent-unit-pain').getByRole('checkbox').check()
      await expect(seen).toHaveCount(0)
    })
  }

  test('zwei Geräte: das zweite verliert die Angabe auch und bringt sie nicht zurück', async ({ browser }) => {
    test.setTimeout(120_000)
    const server = new FakeServer()
    server.consent = [{ user_id: USER, version: SENSITIVE_CONSENT_VERSION, kind: 'self', granted_at: AT, withdrawn_at: null, age_confirmed: true, cleared_withdrawal: null }]
    const store = filledStore()
    Object.assign(store.athletes[0], { trainingBlocks: [block('both')], health: grantConsent(store.athletes[0].health, 'symptoms', AT) })
    const a = (await device(browser, server, store)).page
    await syncRun(a)
    const b = (await device(browser, server, filledStore())).page
    await syncRun(b)
    const marks = (x: Any) => x.trainingBlocks[0].completions.map((c: Any) => c.pain)
    expect(marks(await athlete(b)), 'vorher auf dem zweiten Gerät').toEqual([true, true])
    expect(marks(doc(server)), 'vorher im Konto').toEqual([true, true])
    // Das zweite Gerät ändert ohne Netz etwas anderes am selben Plan.
    await b.context().setOffline(true)
    await b.evaluate((k) => { const d = JSON.parse(localStorage.getItem(k)!); d.athletes[0].trainingBlocks[0].name = 'Umbenannt'; localStorage.setItem(k, JSON.stringify(d)) }, STORE)
    await openWithdrawal(a)
    await a.getByTestId('consent-unit-pain').getByRole('checkbox').check()
    await confirm(a)
    await expect.poll(async () => marks(await athlete(a))).toEqual([false, false])
    await syncRun(a)
    expect(marks(doc(server)), 'im Konto').toEqual([false, false])
    await b.context().setOffline(false)
    await syncRun(b)
    await syncRun(a)
    await syncRun(b)
    for (const p of [a, b]) {
      expect(marks(await athlete(p))).toEqual([false, false])
      expect((await athlete(p)).trainingBlocks[0].name).toBe('Umbenannt')
      expect((await syncState(p)).conflicts).toEqual([])
    }
    expect(marks(doc(server))).toEqual([false, false])
  })
})

test.describe('Steigerung ohne Einwilligung «Symptome»', () => {
  for (const consent of ['missing', 'withdrawn'] as const) {
    test(`${consent}: nie von selbst, nur nach «Übernehmen», mit dem Satz`, async ({ page }) => {
      await seed(page, { consent })
      await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
      await expect(page.getByTestId('own-adjust-panel').getByTestId('pain-no-consent')).toHaveText('KYDON weiss nichts über Beschwerden. Steigere nur, wenn du beschwerdefrei bist.')
      await expect(page.getByTestId('own-adjust-suggested')).toHaveCount(0)
      await page.getByTestId('own-adjust-10').click()
      await expect(page.getByTestId('own-adjust-accept')).toBeVisible()
      const reps = async () => (await read(page, STORE)).athletes[0].trainingBlocks[0].sessions[0].blocks[0].reps
      expect(await reps()).toBe(5)
      await page.getByTestId('own-adjust-accept').click()
      await expect.poll(reps).toBe(6)
    })
  }

  test('mit Einwilligung steht der Satz nicht da', async ({ page }) => {
    await seed(page, { consent: 'granted' })
    await plus10(page)
    await expect(page.getByTestId('pain-no-consent')).toHaveCount(0)
  })

  test('beide Sätze in allen acht Sprachen', () => {
    for (const lang of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']) {
      expect(readDict(lang).adapt.painNoConsent, lang).toBeTruthy()
      const c = readDict(lang).health.consent
      for (const key of ['endsPause', 'keepsPause', 'unitPain_one', 'unitPain_other', 'unitPainSynced_one', 'unitPainSynced_other', 'unitPainTeam']) expect(c[key], `${lang} ${key}`).toBeTruthy()
    }
  })
})
