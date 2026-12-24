import { expect, test, type Page } from '@playwright/test'
import { openDemo, PLAN_ON, PLAN_OFF_REASON, PLAN_LIVE, SKIP_ADVICE, ADVICE_OFF_REASON } from './helpers'
import { doddsMitStufe } from './referenceFixture'

/**
 * Vom Prüftor zum Block (T04) und die Langzeitentwicklung mit Block (T15),
 * durchgehend über die Oberfläche (R11.0). Bisher gab es nur Fachlogik-Fälle
 * und Bildschirmfälle mit von Hand gesetzten Blöcken; der Plan-Bildschirmfall
 * liess null Einheiten als Ergebnis zu.
 *
 * Ausgangslage: der Demobestand als 15-jähriger Ringer (Pflichtbereiche
 * Kraftausdauer, Maximal-, Relativ- und Schnellkraft, Familie
 * combat_grappling). Alle Messungen werden so verschoben, dass die jüngste
 * zehn Tage alt ist — das Tor verlangt höchstens 120 Tage. Die Griffkraft
 * liegt unter der Mitte ihrer Altersreferenz (Dodds et al.): Maximalkraft ist
 * damit eine offene Lücke, für die es eine Regel gibt (Maximalkraft ab
 * 80 % 1RM). Die übrigen Bereiche sind gemessen, haben aber keine geprüfte
 * Referenz und damit keine belegte Lücke.
 *
 * Im Bestand dient die Griffkraft seit Referenzstand T22:00 nur der
 * Orientierung. Für die Abläufe trägt sie hier eine Stufe (`doddsMitStufe`);
 * ein eigener Fall hält fest, was ohne sie geschieht.
 */

const WEAK: Record<string, string[]> = {
  grip_hang_time: ['durationSeconds'],
  pull_up_max_reps: ['reps'],
  deadlift_1rm: ['loadKg', 'one_rm_kg', 'relative_strength_bw'],
}

async function ringerMitLuecke(page: Page, opts: { aktuell: boolean; mitStufe?: boolean }) {
  const geprueft = opts.mitStufe === false ? () => {} : await doddsMitStufe(page)
  await openDemo(page)
  geprueft()
  const geburt = new Date()
  geburt.setUTCFullYear(geburt.getUTCFullYear() - 15)
  geburt.setUTCDate(geburt.getUTCDate() - 60)
  await page.evaluate(({ weak, aktuell, geburt }) => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const a = data.athletes[0]
    a.profile.disciplineId = 'wrestling'
    // Griffkraft mit 15 Jahren (Dodds et al.) ist die Referenz, an der eine offene Lücke hängen kann.
    a.profile.birthDate = geburt
    const latest = Math.max(...a.results.map((r: { performedAt: string }) => new Date(r.performedAt).getTime()))
    const shift = aktuell ? Date.now() - 10 * 86_400_000 - latest : 0
    for (const r of a.results) {
      const keys = weak[r.testSlug]
      if (keys) {
        for (const k of keys) {
          if (k in r.values) r.values[k] = Math.round(r.values[k] * 40) / 100
          if (k in r.metrics) r.metrics[k] = Math.round(r.metrics[k] * 40) / 100
        }
        r.score = Math.round(r.score * 40) / 100
      }
      // 23 kg sitzend liegen mit 15 Jahren zwischen P10 und P25; darunter nennt die Quelle kein Perzentil.
      if (r.testSlug === 'grip_strength') {
        r.values.gripKg = 23
        r.values.posture = 1
        r.metrics.gripKg = 23
        r.score = 23
      }
      r.performedAt = new Date(new Date(r.performedAt).getTime() + shift).toISOString()
    }
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  }, { weak: WEAK, aktuell: opts.aktuell, geburt: geburt.toISOString().slice(0, 10) })
}

/** Heute als Ortsdatum (wie `localDay` in der App), als UTC-Mitternacht zum Rechnen (F19). */
const heuteOrt = () => new Date(`${new Date().toLocaleDateString('sv-SE')}T00:00:00Z`)

/** Montag am oder nach heute, wie mondayOnOrAfter. */
function naechsterMontag(): string {
  const now = heuteOrt()
  const wd = ((now.getUTCDay() + 6) % 7) + 1
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + ((8 - wd) % 7))).toISOString().slice(0, 10)
}
const dateDe = (iso: string) => new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`))

/** Eine Orientierung wählt der Mensch selbst: erst danach entsteht ein Vorschlag. */
const waehleMaxkraft = async (page: Page, jeWoche = '2') => {
  await page.getByTestId('focus-chips').getByRole('button', { name: 'Maxkraft' }).click()
  // Die Häufigkeit ist nur ein Vorschlag der Regel; gesetzt wird sie hier.
  await page.getByTestId('plan-frequency-max_strength').selectOption(jeWoche)
}

test.describe('Prüftor → berechneter Plan → Block (T04)', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test('alte Messungen: das Tor bleibt zu, es gibt keinen Weg zum Berechnen', async ({ page }) => {
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    await ringerMitLuecke(page, { aktuell: false })
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('gate-closed')).toBeVisible()
    await expect(page.getByTestId('gate-compute')).toHaveCount(0)
    await expect(page.getByTestId('gate-level-PRESCRIBE')).toHaveAttribute('data-reached', 'false')
    await expect(page.getByTestId('gate-row-relative_strength')).toHaveAttribute('data-status', 'stale')
  })

  test('Bestand ohne Stufe: nur Orientierung ergibt keine offene Lücke; die Vorschau sagt, warum keine Einheit entsteht', async ({ page }) => {
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    await ringerMitLuecke(page, { aktuell: true, mitStufe: false })
    await page.goto('/plan/neu', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('plan-no-gap')).toContainText('keine Lücke')
    await expect(page.locator('[data-testid^="plan-session-"]')).toHaveCount(0)
    await expect(page.getByTestId('plan-adopt-button')).toBeDisabled()
  })

  test('aktuelle Messungen öffnen das Tor; der Plan zielt auf die offene Lücke und wird als Block übernommen', async ({ page }) => {
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    await ringerMitLuecke(page, { aktuell: true })
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('gate-level-PRESCRIBE')).toHaveAttribute('data-reached', 'true')
    await expect(page.getByTestId('gate-profile')).toContainText('4 von 4 Pflichtbereichen ausreichend gemessen')
    await expect(page.getByTestId('gate-row-relative_strength')).toHaveAttribute('data-status', 'ok')
    await expect(page.getByTestId('gate-row-strength_endurance')).toHaveAttribute('data-status', 'ok')
    await expect(page.getByTestId('gate-closed')).toHaveCount(0)

    // Eine mitgebrachte Phase bleibt durch das Tor erhalten.
    await page.goto('/plan/pruefung?phase=SPECIFIC', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('gate-compute').click()
    await expect(page).toHaveURL(/\/plan\/neu\?phase=SPECIFIC$/)
    await expect(page.getByTestId('plan-phase')).toHaveValue('SPECIFIC')
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('gate-compute').click()
    await expect(page).toHaveURL(/\/plan\/neu$/)
    if (PLAN_LIVE) {
      // Keine geprüfte Regel: die Lücke steht offen da, es entsteht kein Block.
      await expect(page.getByTestId('plan-preview-banner')).toHaveCount(0)
      await expect(page.getByTestId('plan-none')).toBeVisible()
      await expect(page.locator('[data-testid^="plan-session-"]')).toHaveCount(0)
      await expect(page.getByTestId('plan-skipped')).toContainText('Maxkraft: keine passende Regel')
      await expect(page.getByTestId('plan-adopt-button')).toBeDisabled()
      return
    }
    await expect(page.getByTestId('plan-preview-banner')).toBeVisible()
    await expect(page.locator('[data-testid^="plan-session-"]')).toHaveCount(0)
    await waehleMaxkraft(page)
    await expect(page.getByTestId('plan-factors-missing')).toContainText('Zeit je Einheit')
    // Zwei Einheiten Maximalkraft an den ersten freien Tagen (Mo, Di), jede als ungeprüft gekennzeichnet.
    const sessions = page.locator('[data-testid^="plan-session-"]')
    await expect(sessions).toHaveCount(2)
    for (const day of ['1', '2']) {
      const s = page.getByTestId(`plan-session-${day}`)
      await expect(s).toContainText('Maximalkraft ab 80 % 1RM')
      // Aus dem Gruppenvergleich: Grundlage genannt, keine persönliche Vorgabe.
      await expect(s.getByTestId('plan-basis')).toContainText('Grundlage: Modellierte Referenz (Orientierung) — ')
      await expect(s.getByTestId('plan-basis')).toContainText('Eigene Entwicklung, getrennt davon')
      await expect(s.getByTestId('plan-basis')).not.toContainText('[object')
      await expect(s.getByTestId('plan-no-dose')).toBeVisible()
      await expect(s).not.toContainText('2 Sätze bei')
      await expect(s).toContainText('Fachlich noch nicht geprüft')
    }
    // Kraftausdauer ist ohne geprüfte Referenz keine belegte Lücke — also auch keine übergangene.
    await expect(page.getByTestId('plan-skipped')).toHaveCount(0)
    await expect(page.getByTestId('plan-retest')).toContainText('Am Ende von Woche 6 wird erneut gemessen: Kreuzheben (Deadlift) 1RM.')
    expect(await page.getByTestId('plan-preview').innerText()).not.toMatch(/plan\.[a-z]+\.|\{\{/)

    await page.getByTestId('plan-adopt-button').click()
    await expect(page).toHaveURL(/\/plan\/block$/)
    const start = naechsterMontag()
    await expect(page.getByTestId('plan-block')).toContainText(`Der Block beginnt am ${dateDe(start)}.`)
    await expect(page.locator('[data-testid^="block-session-max_strength_80-d"]')).toHaveCount(2)
    await expect(page.getByTestId('block-report')).toContainText('0 von 12 geplanten Einheiten abgeschlossen')
    // Der Block nennt die Grundlage und behauptet keine Dosierung aus der Regel.
    await expect(page.locator('[data-testid^="block-basis-"]').first()).toContainText('Modellierte Referenz')
    await expect(page.getByRole('main')).not.toContainText('Die Dosierung stammt aus der Regel')
    await expect(page.getByTestId('block-metric-deadlift_1rm')).toContainText('Die Messung am Blockende steht noch aus.')

    // Der Block steht so im Bestand, wie er übernommen wurde.
    const blocks = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].trainingBlocks)
    expect(blocks).toHaveLength(1)
    expect(blocks[0]).toMatchObject({ family: 'combat_grappling', disciplineId: 'wrestling', phase: 'BUILD', startDay: start, weeks: 6, status: 'active', retestMetrics: ['deadlift_1rm'] })
    expect(blocks[0].sessions.map((s: { day: number; ruleId: string }) => [s.day, s.ruleId])).toEqual([[1, 'max_strength_80'], [2, 'max_strength_80']])
    for (const s of blocks[0].sessions as { blocks: unknown[]; note: string }[]) {
      expect(s.blocks).toEqual([])
      expect(s.note).toContain('Modellierte Referenz')
    }

    // Ein zweiter Besuch der Planseite bietet den Weg zum laufenden Block an.
    await page.goto('/plan/neu', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('plan-to-block').click()
    await expect(page).toHaveURL(/\/plan\/block$/)
  })
})

/** Je Test nur die jüngste Messung, dazu eine zweite eine Stunde davor: zwei Messungen, kein zweiter Tag. */
const nurEinTag = (page: Page) =>
  page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    const a = data.athletes[0]
    const latest = new Map<string, { id: string; testSlug: string; performedAt: string }>()
    for (const r of [...a.results].sort((x: { performedAt: string }, y: { performedAt: string }) => x.performedAt.localeCompare(y.performedAt))) latest.set(r.testSlug, r)
    // Feste Uhrzeiten: «eine Stunde davor» läge zwischen 0 und 1 Uhr am Vortag und wäre ein zweiter Messtag.
    const um = (r: { performedAt: string }, zeit: string) => `${r.performedAt.slice(0, 10)}T${zeit}:00.000Z`
    a.results = [...latest.values()].flatMap((r) => [{ ...r, performedAt: um(r, '12:00') }, { ...r, id: `${r.id}-b`, performedAt: um(r, '11:00') }])
    localStorage.setItem('kydon.data.v1', JSON.stringify(data))
  })

test.describe('Gesperrtes Tor: nur neue Berechnungen', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test('/plan/neu zählt wie das Tor: zwei Messungen am selben Tag ergeben keine Einheit', async ({ page }) => {
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    test.skip(PLAN_LIVE, 'ohne geprüfte Regel entsteht ohnehin keine Einheit')
    await ringerMitLuecke(page, { aktuell: true })
    await nurEinTag(page)
    await page.goto('/plan/neu', { waitUntil: 'domcontentloaded' })
    // Zu wenige Messungen: es gibt noch keine Regel, also auch keine Häufigkeit zu setzen.
    await page.getByTestId('focus-chips').getByRole('button', { name: 'Maxkraft' }).click()
    await expect(page.getByTestId('plan-skipped')).toContainText('Maxkraft: zu wenige Messungen')
    await expect(page.locator('[data-testid^="plan-session-"]')).toHaveCount(0)
    await expect(page.getByTestId('plan-adopt-button')).toBeDisabled()
  })

  test('ein laufender Block bleibt stehen, auch wenn das Tor inzwischen zu ist', async ({ page }) => {
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    test.skip(PLAN_LIVE, 'ohne geprüfte Regel lässt sich kein berechneter Block übernehmen')
    await ringerMitLuecke(page, { aktuell: true })
    await page.goto('/plan/neu', { waitUntil: 'domcontentloaded' })
    await waehleMaxkraft(page)
    await page.getByTestId('plan-adopt-button').click()
    await expect(page).toHaveURL(/\/plan\/block$/)
    await nurEinTag(page)
    await page.goto('/plan/pruefung', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('gate-closed')).toBeVisible()
    await page.goto('/plan/block', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-testid^="block-session-max_strength_80-d"]')).toHaveCount(2)
  })
})

test.describe('Langzeitentwicklung mit Block (T15)', () => {
  test.skip(!PLAN_ON, PLAN_OFF_REASON)
  test('der übernommene Block erscheint als laufend mit offener Messung; zwölf Wochen ohne Prognose', async ({ page }) => {
    test.skip(PLAN_LIVE, 'ohne geprüfte Regel lässt sich kein berechneter Block übernehmen')
    test.skip(SKIP_ADVICE, ADVICE_OFF_REASON)
    await ringerMitLuecke(page, { aktuell: true })
    await page.goto('/plan/neu', { waitUntil: 'domcontentloaded' })
    await waehleMaxkraft(page)
    await page.getByTestId('plan-adopt-button').click()
    await expect(page).toHaveURL(/\/plan\/block$/)
    const id = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0].trainingBlocks[0].id as string)

    await page.goto('/plan/entwicklung', { waitUntil: 'domcontentloaded' })
    const weeks = page.locator('[data-testid^="dev-week-"]')
    await expect(weeks).toHaveCount(12)
    // Die letzte Säule ist die Woche mit dem heutigen Tag (Montag als Wochenbeginn).
    const now = heuteOrt()
    const wd = ((now.getUTCDay() + 6) % 7) + 1
    const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (wd - 1))).toISOString().slice(0, 10)
    await expect(weeks.last()).toHaveAttribute('data-testid', `dev-week-${monday}`)
    await expect(page.getByTestId('dev-weeks')).toContainText('0 erledigt insgesamt')

    const block = page.getByTestId(`dev-block-${id}`)
    await expect(block).toContainText('Aufbau')
    await expect(block).toContainText('läuft')
    await expect(block).toContainText(`${dateDe(naechsterMontag())} · 6 Wochen · 0 von 12 geplanten Einheiten abgeschlossen`)
    await expect(page.getByTestId(`dev-metric-${id}-deadlift_1rm`)).toContainText('Kreuzheben (Deadlift) 1RM: Die Messung am Blockende steht noch aus.')
    const text = await page.getByTestId('plan-development').innerText()
    expect(text).not.toMatch(/Prognose|wirst|erreichst|\{\{|dev\./)
  })
})
