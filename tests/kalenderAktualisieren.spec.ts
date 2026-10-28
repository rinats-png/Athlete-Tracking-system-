import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openDemo } from './helpers'

/**
 * «Kalender aktualisieren» ohne Server (Variante a, docs/kalender-erinnerung.md):
 * feste UID je Termin, SEQUENCE und LAST-MODIFIED aus dem Merkzettel des
 * letzten Exports, gestrichene Einheiten als STATUS:CANCELLED, Hinweis in der
 * App, wenn sich der Plan seit dem Export geändert hat.
 */

const ev = (uid: string, date: string, over: Record<string, unknown> = {}) => ({ uid, date, title: 'Lauf', description: 'Grundlage', time: '18:00', durationMin: 45, alarm: { minutesBefore: 30, dayAt: '08:00' }, ...over })

test.describe('Kalender aktualisieren: Fachlogik', () => {
  test('erster Export: Zähler 0; unverändert: gleicher Zähler und Zeitpunkt; geändert: Zähler +1, gleiche UID', async () => {
    const { planExport, exportPending } = await import('../src/lib/export/icsSync')
    const keep = new Set(['b-a-2026-11-02', 'b-k-2026-11-04'])
    const first = planExport([ev('b-a-2026-11-02', '2026-11-02'), ev('b-k-2026-11-04', '2026-11-04')], keep, null, '2026-10-30', '2026-10-30T08:00:00.000Z')
    expect(first.events.map((e) => e.sequence)).toEqual([0, 0])
    expect(first.changed).toBe(2)
    expect(exportPending([ev('b-a-2026-11-02', '2026-11-02'), ev('b-k-2026-11-04', '2026-11-04')], keep, first.record, '2026-10-31')).toBe(false)
    // Ohne früheren Export gibt es nichts zu aktualisieren.
    expect(exportPending([ev('b-a-2026-11-02', '2026-11-02')], keep, null, '2026-10-31')).toBe(false)

    // Termin verschoben (UID hängt am Plantermin) und andere Uhrzeit.
    const moved = [ev('b-a-2026-11-02', '2026-11-03', { time: '07:00' }), ev('b-k-2026-11-04', '2026-11-04')]
    expect(exportPending(moved, keep, first.record, '2026-10-31')).toBe(true)
    const second = planExport(moved, keep, first.record, '2026-10-31', '2026-10-31T09:00:00.000Z')
    expect(second.changed).toBe(1)
    const a = second.events.find((e) => e.uid === 'b-a-2026-11-02')!
    const k = second.events.find((e) => e.uid === 'b-k-2026-11-04')!
    expect([a.sequence, a.lastModified]).toEqual([1, '2026-10-31T09:00:00.000Z'])
    expect([k.sequence, k.lastModified]).toEqual([0, '2026-10-30T08:00:00.000Z'])
  })

  test('gestrichen → einmal abgesagt (Zähler +1), danach unverändert wiederholt; erledigt und vergangen nie abgesagt', async () => {
    const { planExport, exportPending } = await import('../src/lib/export/icsSync')
    const all = [ev('b-a-2026-11-02', '2026-11-02'), ev('b-k-2026-11-04', '2026-11-04'), ev('b-e-2026-11-06', '2026-11-06'), ev('b-p-2026-10-29', '2026-10-29')]
    const first = planExport(all, new Set(all.map((e) => e.uid)), null, '2026-10-29', '2026-10-29T08:00:00.000Z')
    // a gestrichen (nicht mehr im Plan), k erledigt (noch im Plan, nicht mehr offen), p liegt in der Vergangenheit.
    const keep = new Set(['b-k-2026-11-04', 'b-e-2026-11-06', 'b-p-2026-10-29'])
    const open = [ev('b-e-2026-11-06', '2026-11-06')]
    expect(exportPending(open, keep, first.record, '2026-10-31')).toBe(true)
    const second = planExport(open, keep, first.record, '2026-10-31', '2026-10-31T10:00:00.000Z')
    expect(second.cancelled).toBe(1)
    expect(second.events.map((e) => [e.uid, e.cancelled, e.sequence])).toEqual([['b-e-2026-11-06', false, 0], ['b-a-2026-11-02', true, 1]])
    expect(second.events[1].alarm).toBeNull()
    // Nächster Export: Absage bleibt mit gleichem Zähler drin, nichts gilt als geändert.
    expect(exportPending(open, keep, second.record, '2026-10-31')).toBe(false)
    const third = planExport(open, keep, second.record, '2026-10-31', '2026-10-31T11:00:00.000Z')
    expect(third.changed).toBe(0)
    expect(third.events.find((e) => e.uid === 'b-a-2026-11-02')).toMatchObject({ cancelled: true, sequence: 1, lastModified: '2026-10-31T10:00:00.000Z' })
    // Ist der Tag der Absage vorbei, fällt sie aus Merkzettel und Datei.
    const later = planExport(open, keep, third.record, '2026-11-03', '2026-11-03T08:00:00.000Z')
    expect(later.events.map((e) => e.uid)).toEqual(['b-e-2026-11-06'])
  })

  test('Kalenderdatei: SEQUENCE, LAST-MODIFIED, STATUS; Absage ohne Alarm; feste UID auch in der Rotation', async () => {
    const { buildPlanIcs } = await import('../src/lib/export/ics')
    const { planEventUid, parseExportRecord, planExport } = await import('../src/lib/export/icsSync')
    const ics = buildPlanIcs(
      [
        { ...ev('b-a-2026-11-02', '2026-11-02'), sequence: 2, lastModified: '2026-10-31T09:00:00.000Z' },
        { ...ev('b-k-2026-11-04', '2026-11-04'), sequence: 1, lastModified: '2026-10-31T10:00:00.000Z', cancelled: true },
      ],
      new Date('2026-10-31T12:00:00Z'),
      'Europe/Berlin',
    )
    expect(ics).toContain('UID:b-a-2026-11-02@kydon-plan\r\nDTSTAMP:20261031T120000Z\r\nSEQUENCE:2\r\nLAST-MODIFIED:20261031T090000Z\r\nSTATUS:CONFIRMED\r\n')
    expect(ics).toContain('UID:b-k-2026-11-04@kydon-plan\r\nDTSTAMP:20261031T120000Z\r\nSEQUENCE:1\r\nLAST-MODIFIED:20261031T100000Z\r\nSTATUS:CANCELLED\r\n')
    // Nur der bestätigte Termin trägt einen Alarm.
    expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(1)
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
    expect(planEventUid('b', 's1', '2026-11-02', 3, false)).toBe('b-s1-2026-11-02')
    expect(planEventUid('b', 's1', '2026-11-02', 3, true)).toBe('b-s1-w3')
    // Merkzettel übersteht JSON und verwirft Unpassendes.
    const rec = planExport([ev('x', '2026-11-02')], new Set(['x']), null, '2026-10-31', '2026-10-31T00:00:00.000Z').record
    expect(parseExportRecord(JSON.parse(JSON.stringify(rec)))?.events.x.fp).toBe(rec.events.x.fp)
    expect(parseExportRecord({ v: 2 })).toBeNull()
    expect(parseExportRecord({ v: 1, at: 'x', events: { y: { fp: 1 } } })?.events).toEqual({})
  })
})

/* ---------- Bildschirm ---------- */

const todayUtc = () => new Date().toISOString().slice(0, 10)
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const mondayOf = (d: string) => addDays(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7))
const mkSession = (id: string, day: number) => ({ id, day, weekFrom: 1, weekTo: null, kind: 'open', title: '', note: '', ruleId: null, ruleVersion: null, primaryIntent: 'AEROBIC_BASE', evidenceStrength: null, evidenceSpecificity: null, plannedDurationMin: 40, highIntensity: false, blocks: [], retestMetric: '', coachModified: false, coachModificationReason: null, removed: false })

async function seedBlock(page: Page) {
  const now = new Date().toISOString()
  const block = { id: 'bt', name: 'Zeitplan', family: 'hybrid', disciplineId: null, phase: 'BUILD', startDay: mondayOf(todayUtc()), weeks: 2, retestMetrics: [], templateId: null, assignmentId: null, eventDay: null, sessions: [1, 2, 3, 4, 5, 6, 7].map((d) => mkSession(`s${d}`, d)), completions: [], libraryPlanId: null, libraryVersion: null, planVersion: 1, adjustments: [], moves: [], status: 'active', createdAt: now, updatedAt: now }
  await page.evaluate((b) => {
    const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    d.athletes[0].trainingBlocks = [b]
    localStorage.setItem('kydon.data.v1', JSON.stringify(d))
  }, block)
}

async function download(page: Page, testId: string): Promise<string> {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId(testId).click()])
  return readFileSync((await file.path()) as string, 'utf8')
}

test.describe('Kalender aktualisieren: Bildschirm', () => {
  test('Export merkt sich den Stand; Einheit gestrichen → Hinweis, «Kalender aktualisieren» liefert die Absage, danach kein Hinweis', async ({ page }) => {
    await openDemo(page)
    await seedBlock(page)
    await page.goto('/plan/kalender', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('plan-calendar')).toBeVisible()
    // Noch nie exportiert: nichts zu aktualisieren.
    await expect(page.getByTestId('cal-sync')).toHaveCount(0)

    const first = await download(page, 'cal-ics')
    const today = todayUtc()
    const wd = ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7) + 1
    const uid = `UID:bt-s${wd}-${today}@kydon-plan`
    expect(first).toContain(`${uid}\r\n`)
    expect(first).toMatch(new RegExp(`${uid}\\r\\nDTSTAMP:\\d{8}T\\d{6}Z\\r\\nSEQUENCE:0\\r\\nLAST-MODIFIED:\\d{8}T\\d{6}Z\\r\\nSTATUS:CONFIRMED`))
    expect(first).not.toContain('STATUS:CANCELLED')
    await expect(page.getByTestId('cal-sync-done')).toBeVisible()
    await expect(page.getByTestId('cal-sync')).toHaveCount(0)
    const record = await page.evaluate(() => JSON.parse(localStorage.getItem('kydon.calendar.export.v1') as string))
    expect(record.v).toBe(1)
    expect(Object.keys(record.events)).toContain(`bt-s${wd}-${today}`)

    // Die heutige Einheit wird gestrichen (Coach Override).
    await page.evaluate((id) => {
      const d = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
      const s = d.athletes[0].trainingBlocks[0].sessions.find((x: { id: string }) => x.id === id)
      s.removed = true
      localStorage.setItem('kydon.data.v1', JSON.stringify(d))
    }, `s${wd}`)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('cal-sync')).toBeVisible()
    await expect(page.getByTestId('cal-sync')).toContainText('öffne sie danach')

    const second = await download(page, 'cal-sync-update')
    expect(second).toMatch(new RegExp(`${uid}\\r\\nDTSTAMP:\\d{8}T\\d{6}Z\\r\\nSEQUENCE:1\\r\\nLAST-MODIFIED:\\d{8}T\\d{6}Z\\r\\nSTATUS:CANCELLED`))
    // Die übrigen Termine bleiben bei Zähler 0 (unverändert).
    const other = `UID:bt-s${(wd % 7) + 1}-${addDays(today, 1)}@kydon-plan`
    if (wd < 7) expect(second).toMatch(new RegExp(`${other}\\r\\nDTSTAMP:\\d{8}T\\d{6}Z\\r\\nSEQUENCE:0\\r\\n`))
    await expect(page.getByTestId('cal-sync')).toHaveCount(0)
    await expect(page.getByTestId('cal-sync-done')).toContainText('Als abgesagt mitgeliefert')
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over).toBeLessThanOrEqual(0)
  })
})
