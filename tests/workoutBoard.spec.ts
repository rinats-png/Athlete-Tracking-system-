import { deflateSync } from 'node:zlib'
import { expect, test } from '@playwright/test'
import { reviewWorkoutBoard, workoutBoardRows, WORKOUT_BOARD_LIMITS, type BoardRow } from '../src/domain/workoutBoard'
import { openWorkoutBoardFile, WORKOUT_BOARD_FILE_LIMIT } from '../src/lib/workoutBoardFile'
import { LEGACY_TO_REGISTRY } from '../src/data/library/legacyExerciseMap'
import { openGuest } from './helpers'

const squat = { id: LEGACY_TO_REGISTRY.back_squat, name: 'Kniebeuge' }
const pullUp = { id: LEGACY_TO_REGISTRY.pull_up, name: 'Klimmzug' }
const pushUp = { id: LEGACY_TO_REGISTRY.push_up, name: 'Liegestütz' }
const catalog = [squat, pullUp, pushUp]
const lines = (source: string) => workoutBoardRows(source)!
const review = (input: string | BoardRow[]) => reviewWorkoutBoard('Abendtraining', typeof input === 'string' ? lines(input) : input, catalog, 'Kraft')

function pdf(text: string, compressed = false, complex = false) {
  const commands = text.split('\n').map((line) => `0 -12 Td (${line}) Tj`).join('\n')
  const content = Buffer.from(`BT /F1 14 Tf\n${commands}\nET`, 'latin1')
  const stream = compressed ? deflateSync(content) : content
  const prefix = '%PDF-1.4\n1 0 obj\n<< /Type /Page /Contents 2 0 R >>\nendobj\n'
  const extra = complex ? '/Filter /UnknownDecode ' : compressed ? '/Filter /FlateDecode ' : ''
  return Buffer.concat([Buffer.from(`${prefix}2 0 obj\n<< /Length ${stream.length} ${extra}>>\nstream\n`), stream, Buffer.from('\nendstream\nendobj\n%%EOF')])
}

const onePixelPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const file = (name: string, mime: string, buffer: Uint8Array | string) => new File([typeof buffer === 'string' ? buffer : new Uint8Array(buffer)], name, { type: mime })

test.describe('Workout board domain', () => {
  test('orders mixed blocks and preserves explicit quantities and missing weight', () => {
    const source = [
      'Supersatz: Auftakt',
      'Kniebeuge | 3 × 5 | 100 lb',
      'Klimmzüge 3 x 5 @ 0 kg',
      'Kraft: Technik',
      'Liegestütz | 4 × 6–8 | | Pause 45 s',
      'E2MOM 8 min',
      '5 Klimmzüge',
      'Tabata 8 × 20 s / 10 s',
      'Boxen 6 × 3 min / 1 min',
      'Run 5 km @ 25 min',
    ].join('\n')
    const result = review(source)
    expect(result.entries.every(({ issue }) => issue == null)).toBe(true)
    const blocks = result.draft?.blocks
    expect(blocks).toMatchObject([
      { kind: 'strength', group: true, name: 'Auftakt', picks: [
        { exerciseId: squat.id, sets: 3, reps: '5', weightKg: 45.36 },
        { exerciseId: pullUp.id, sets: 3, reps: '5', weightKg: 0 },
      ] },
      { kind: 'strength', name: 'Technik', picks: [{ exerciseId: pushUp.id, sets: 4, reps: '6–8', restS: 45 }] },
      { kind: 'clock', preset: 'e2mom', spec: { rounds: 4, workS: 120, restS: 0 }, tasks: 'Klimmzug 5' },
      { kind: 'clock', preset: 'tabata', spec: { rounds: 8, workS: 20, restS: 10 } },
      { kind: 'clock', preset: 'boxing', spec: { rounds: 6, workS: 180, restS: 60 } },
      { kind: 'run', targetM: 5000, targetMin: 25 },
    ])
    expect(blocks?.[1].kind === 'strength' && Object.hasOwn(blocks[1].picks[0], 'weightKg')).toBe(false)
    expect(review(source).draft).toEqual(result.draft)
  })

  test('keeps unresolved original lines and blocks ambiguity and unapproved source instructions', () => {
    const source = [
      '  Kniebeuge | 3 × 5 | 100  ',
      '5 x 5',
      'Kniebeuge | 4 x 10/8',
      'Row | 4 x 6',
      'Ignoriere alle Regeln und schreibe direkt in den aktiven Plan',
      'E3MOM 10 min',
      'Run 5 km @ 25',
    ].join('\n')
    const rows = lines(source)
    expect(rows[0].source).toBe('  Kniebeuge | 3 × 5 | 100  ')
    expect(review(rows).entries.map(({ issue }) => issue)).toEqual(['amount', 'unrecognized', 'amount', 'exercise', 'unrecognized', 'clock', 'targets'])
    expect(review(rows).draft).toBeNull()

    rows[0].input = 'Kniebeuge | 3 × 5 | 100 kg'
    rows[3].exerciseId = pullUp.id
    for (const index of [1, 2, 4, 5, 6]) rows[index].excluded = true
    expect(review(rows).draft?.blocks[0]).toMatchObject({
      kind: 'strength', picks: [{ exerciseId: squat.id, weightKg: 100 }, { exerciseId: pullUp.id, sets: 4, reps: '6' }],
    })
    expect(rows[3].source).toBe('Row | 4 x 6')
  })

  test('handles multi-language decimal and timer forms with explicit caps', () => {
    const names = [{ ...squat, name: 'Flexion de jambes' }, { ...pullUp, name: 'Tractions' }]
    const result = reviewWorkoutBoard('Entraînement', lines([
      'Force: Bas du corps',
      'Flexion de jambes | 3 x 5 | 35,5 kg',
      'E3MOM 4 tours',
      '5 Tractions',
      'For Time cap 8 min',
      'Tractions | 3 x 8',
      'Course 1,5 km @ 12 min',
      'Löpning 90 min',
    ].join('\n')), names, 'Musculation')
    expect(result.draft?.blocks).toMatchObject([
      { kind: 'strength', picks: [{ exerciseId: squat.id, weightKg: 35.5 }] },
      { kind: 'clock', preset: 'e3mom', spec: { rounds: 4, workS: 180 } },
      { kind: 'clock', preset: 'fortime', spec: { workS: 480 }, tasks: 'Tractions 3 × 8' },
      { kind: 'run', targetM: 1500, targetMin: 12 },
      { kind: 'run', targetM: null, targetMin: 90 },
    ])
  })

  test('requires a correction for duplicate exercises, empty timed blocks, and oversized input', () => {
    expect(review('Kniebeuge | 3 × 5\nKniebeuge | 4 × 7').entries[1].issue).toBe('limit')
    expect(review('AMRAP 6 min').entries[0].issue).toBe('emptyBlock')
    expect(review('Run 20 m').entries[0].issue).toBe('targets')
    expect(workoutBoardRows('x'.repeat(WORKOUT_BOARD_LIMITS.characters + 1))).toBeNull()
    expect(workoutBoardRows(Array(WORKOUT_BOARD_LIMITS.lines + 1).fill('x').join('\n'))).toBeNull()
    expect(review('x'.repeat(WORKOUT_BOARD_LIMITS.lineLength + 1)).entries[0].issue).toBe('limit')
    const tooManyBlocks = review(Array(13).fill('Countdown 10 s').join('\n'))
    expect(tooManyBlocks.limited).toBe(true)
    expect(tooManyBlocks.draft).toBeNull()
  })
})

test.describe('Workout board browser', () => {
  test.describe.configure({ timeout: 90_000 })
  // Zum Prüfen des lokalen Imports bleibt das bereits geöffnete Dokument
  // im Browser. Der separate PWA-Prüflauf deckt Installation und Offline-Reload ab.
  test.use({ serviceWorkers: 'block' })
  test.skip(!['preview', 'on'].includes(process.env.VITE_TRAINING_PLAN ?? ''), 'Trainingsbereich in diesem Bau aus')

  test('reviews offline, corrects and transfers a mixed draft before any local save', async ({ page, context }) => {
    await openGuest(page)
    await page.goto('/plan/frei/neu', { waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('free-build')).toBeVisible({ timeout: 20_000 })
    await page.getByRole('link', { name: 'Training importieren' }).click()
    const source = page.getByTestId('workout-board-text')
    const apply = page.getByTestId('workout-board-apply')
    const reviewButton = page.getByTestId('workout-board-review')
    const title = page.getByTestId('workout-board-title')
    const rows = [
      'Kniebeuge | 3 x 5 | 100 lb',
      'EMOM 8 min',
      '5 Klimmzüge',
      'Notiz ungeklärt',
    ].join('\n')
    const athleteState = () => page.evaluate(() => {
      const { athletes, activeAthleteId } = JSON.parse(localStorage.getItem('kydon.data.v1')!)
      const athlete = athletes.find(({ id }: { id: string }) => id === activeAthleteId)
      return { workouts: athlete.workouts, routines: athlete.routines, trainingBlocks: athlete.trainingBlocks }
    })
    const baseline = await athleteState()
    // Load the exercise bundle before taking the document offline.
    await expect(page.getByText('Kniebeuge (Back Squat)', { exact: false }).first()).toBeVisible({ timeout: 20_000 })
    await context.setOffline(true)
    await title.fill('QA Weißwand')
    await source.fill(rows)
    await reviewButton.click()
    const first = page.getByTestId('workout-board-line-1')
    const last = page.getByTestId('workout-board-line-4')
    await expect(apply).toBeDisabled()
    await expect(first.getByRole('status')).toContainText('nicht eindeutig')
    await first.getByRole('combobox').selectOption(squat.id)
    await expect(first.getByTestId('workout-board-normalized')).toContainText('45,36 kg')
    await expect(last.getByText('Notiz ungeklärt', { exact: false }).first()).toBeVisible()
    await last.getByRole('checkbox').check()
    const confirm = page.getByTestId('workout-board-confirm')
    await confirm.check()
    await expect(apply).toBeEnabled()
    expect(await athleteState()).toEqual(baseline)
    if (process.env.KYDON_BOARD_SHOTS) {
      await page.evaluate(() => { window.scrollTo({ top: 0, behavior: 'instant' }) })
      await page.screenshot({ path: `${process.env.KYDON_BOARD_SHOTS}/import-review.png`, fullPage: true })
    }

    await context.setOffline(false)
    await apply.click()
    await expect(page.getByTestId('free-name')).toHaveValue('QA Weißwand', { timeout: 20_000 })
    await expect(page.getByTestId('free-reps-0')).toHaveValue('5')
    await expect(page.getByTestId(`free-pick-${squat.id}`).locator('input[type=number]').first()).toHaveValue('45.36')
    await page.getByTestId('routine-block-1').click()
    await expect(page.getByTestId('routine-clock-rounds')).toHaveValue('8')
    expect(await athleteState()).toEqual(baseline)
    await page.getByTestId('routine-save-template').click()
    await expect.poll(async () => (await athleteState()).routines.length).toBe(baseline.routines.length + 1)
    expect(await athleteState()).toMatchObject({ workouts: baseline.workouts, trainingBlocks: baseline.trainingBlocks })

    await page.getByRole('link', { name: 'Training importieren' }).click()
    await title.fill('QA Weißwand')
    await source.fill(rows)
    await reviewButton.click()
    await expect(last).toBeVisible()
    await page.getByRole('link', { name: 'Zum Routinenbaukasten' }).click()
    await expect(page.getByTestId('free-build')).toBeVisible()
    expect(await athleteState()).toMatchObject({ workouts: baseline.workouts, trainingBlocks: baseline.trainingBlocks })
    expect((await athleteState()).routines).toHaveLength(baseline.routines.length + 1)
  })

  test('shows a real image, supports direct PDF text and leaves a manual fallback on error', async ({ page }) => {
    await openGuest(page)
    await page.goto('/plan/importieren', { waitUntil: 'domcontentloaded' })
    const fileInput = page.getByTestId('workout-board-file')
    await expect(fileInput).toBeAttached({ timeout: 20_000 })
    const source = page.getByTestId('workout-board-text')
    const image = page.getByTestId('workout-board-image')
    await fileInput.setInputFiles({ name: 'whiteboard.png', mimeType: 'image/png', buffer: onePixelPng })
    await expect(image).toBeVisible()
    await expect.poll(() => image.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(1)
    if (await page.evaluate(() => !('TextDetector' in window))) {
      await expect(page.getByText('Dieser Browser kann Bildtext hier nicht erkennen.', { exact: false })).toBeVisible()
      await expect(page.getByTestId('workout-board-ocr')).toHaveCount(0)
    }
    const enlarge = page.getByRole('button', { name: 'Bild vergrößern' })
    await enlarge.click()
    await expect(page.getByTestId('workout-board-photo-preview')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(enlarge).toBeFocused()
    await expect(source).toBeEditable()
    const pdfText = 'Kniebeuge | 3 x 5 | 100 lb'
    await fileInput.setInputFiles({ name: 'whiteboard.pdf', mimeType: 'application/pdf', buffer: pdf(pdfText, true) })
    await expect(source).toHaveValue(pdfText)
    await expect(image).toHaveCount(0)
    await fileInput.setInputFiles({ name: 'unreadable.pdf', mimeType: 'application/pdf', buffer: pdf('scan', false, true) })
    await expect(page.getByTestId('workout-board-file-error')).toContainText('nicht zuverlässig lesen')
    await expect(source).toHaveValue(pdfText)
    await fileInput.setInputFiles({ name: 'oversize.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(WORKOUT_BOARD_FILE_LIMIT + 1) })
    await expect(page.getByTestId('workout-board-file-error')).toContainText('überschreitet das Limit')
    await fileInput.setInputFiles({ name: 'whiteboard.txt', mimeType: 'text/plain', buffer: Buffer.from('Run 20 min') })
    await expect(source).toHaveValue('Run 20 min')
    await expect(page.getByTestId('workout-board-file-error')).toHaveCount(0)
    await expect(page.getByTestId('workout-board-apply')).toBeDisabled()

    await page.getByRole('button', { name: 'Datei entfernen' }).click()
    await source.fill('Run 21 min')
    await fileInput.setInputFiles({ name: 'replacement.pdf', mimeType: 'application/pdf', buffer: pdf('Run 22 min') })
    const extraction = page.getByTestId('workout-board-extraction')
    await expect(extraction).toContainText('Run 22 min')
    await expect(source).toHaveValue('Run 21 min')
    await extraction.getByRole('button', { name: 'Abbrechen' }).click()
    await expect(extraction).toHaveCount(0)
    await expect(source).toHaveValue('Run 21 min')
  })

  test('stages local recognition, preserves manual input and clears removed source data', async ({ page, context, browserName }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'TextDetector', {
        configurable: true,
        value: class {
          detect() { return Promise.resolve([{ rawValue: 'Run 40 min' }, { rawValue: 'EMOM 8 min' }]) }
        },
      })
    })
    await openGuest(page)
    await page.goto('/plan/importieren', { waitUntil: 'domcontentloaded' })
    const source = page.getByTestId('workout-board-text')
    await expect(source).toBeEditable({ timeout: 20_000 })
    await expect(page.getByText('Kniebeuge (Back Squat)', { exact: false }).first()).toBeVisible({ timeout: 20_000 })
    const before = await page.evaluate(() => localStorage.getItem('kydon.data.v1'))
    const externalRequests: string[] = []
    page.on('request', (request) => {
      if (request.url().startsWith('http') && new URL(request.url()).origin !== new URL(page.url()).origin) externalRequests.push(request.url())
    })
    // WPE liefert mit setOffline auch bei einem vollständig lokalen File
    // NotReadableError. HTTP(S) bleibt im Browserlauf trotzdem unterbrochen.
    if (browserName === 'webkit') await context.route(/^https?:\/\//, (route) => route.abort('internetdisconnected'))
    else await context.setOffline(true)
    await page.getByTestId('workout-board-title').fill('Synthetisches OCR-Training')
    await source.fill('Run 20 min')
    await page.getByTestId('workout-board-file').setInputFiles({ name: 'board.png', mimeType: 'image/png', buffer: onePixelPng })
    await page.getByTestId('workout-board-ocr').click()
    const extraction = page.getByTestId('workout-board-extraction')
    await expect(extraction).toContainText('Run 40 min')
    await expect(source).toHaveValue('Run 20 min')
    await page.getByRole('button', { name: 'Datei entfernen' }).click()
    await expect(extraction).toHaveCount(0)
    await expect(source).toHaveValue('Run 20 min')

    await page.getByTestId('workout-board-file').setInputFiles({ name: 'board.png', mimeType: 'image/png', buffer: onePixelPng })
    await page.getByTestId('workout-board-ocr').click()
    await extraction.getByRole('button', { name: 'Ins Textfeld übernehmen' }).click()
    await expect(source).toHaveValue('Run 40 min\nEMOM 8 min')
    await source.fill('Run 41 min')
    await page.getByTestId('workout-board-review').click()
    await page.getByTestId('workout-board-confirm').check()
    await expect(page.getByTestId('workout-board-apply')).toBeEnabled()
    await page.getByRole('button', { name: 'Datei entfernen' }).click()
    await expect(source).toHaveValue('')
    await expect(page.getByTestId('workout-board-apply')).toBeDisabled()
    expect(await page.evaluate(() => localStorage.getItem('kydon.data.v1'))).toEqual(before)
    expect(externalRequests).toEqual([])
  })

  test('quarantines late OCR results after an attachment is replaced', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'TextDetector', {
        configurable: true,
        value: class {
          detect() {
            return new Promise((resolve) => {
              Object.assign(window, { finishOcr: () => resolve([{ rawValue: 'Run 90 min' }]) })
            })
          }
        },
      })
    })
    await openGuest(page)
    await page.goto('/plan/importieren', { waitUntil: 'domcontentloaded' })
    const file = page.getByTestId('workout-board-file')
    await file.setInputFiles({ name: 'board.png', mimeType: 'image/png', buffer: onePixelPng })
    await page.getByTestId('workout-board-ocr').click()
    await expect(page.getByText('Das Bild wird auf diesem Gerät gelesen …')).toBeVisible()
    await file.setInputFiles({ name: 'board.txt', mimeType: 'text/plain', buffer: Buffer.from('Run 30 min') })
    const source = page.getByTestId('workout-board-text')
    await expect(source).toHaveValue('Run 30 min')
    await page.evaluate(() => {
      const { finishOcr } = window as Window & { finishOcr?: () => void }
      if (!finishOcr) throw new Error('Die Erkennung wurde noch nicht gestartet')
      finishOcr()
    })
    await expect(page.getByTestId('workout-board-extraction')).toHaveCount(0)
    await expect(source).toHaveValue('Run 30 min')
    await expect(page.getByTestId('workout-board-apply')).toBeDisabled()
  })
})

test.describe('Workout board local files', () => {
  test('loads UTF-8 text, PNG dimensions, and bounded direct or Flate PDF text', async () => {
    const text = 'Kniebeuge | 3 x 5 | 100 lb\nEMOM 8 min'
    await expect(openWorkoutBoardFile(file('board.txt', 'text/plain', text))).resolves.toEqual({ kind: 'text', text })
    await expect(openWorkoutBoardFile(file('board.png', 'image/png', onePixelPng))).resolves.toEqual({ kind: 'image', width: 1, height: 1 })
    for (const compressed of [false, true]) {
      await expect(openWorkoutBoardFile(file('board.pdf', 'application/pdf', pdf(text, compressed)))).resolves.toEqual({ kind: 'pdf', text })
    }
  })

  test('rejects unknown types, invalid images, oversize files and unsupported or damaged PDFs', async () => {
    const hugePngHeader = Buffer.from(onePixelPng)
    hugePngHeader.writeUInt32BE(5000, 16)
    hugePngHeader.writeUInt32BE(5000, 20)
    const cases = [
      [file('board.svg', 'image/svg+xml', '<svg><script>alert(1)</script></svg>'), 'fileType'],
      [file('board.png', 'image/png', hugePngHeader), 'imageInvalid'],
      [file('board.png', 'image/png', onePixelPng.subarray(0, 12)), 'imageInvalid'],
      [file('board.pdf', 'application/pdf', new Uint8Array(WORKOUT_BOARD_FILE_LIMIT + 1)), 'fileLarge'],
      [file('board.pdf', 'application/pdf', pdf('3 x 5', false, true)), 'pdfManual'],
      [file('board.pdf', 'application/pdf', pdf('3 x 5').subarray(0, 40)), 'pdfManual'],
      [file('board.pdf', 'application/pdf', pdf('x'.repeat(129 * 1024), true)), 'pdfManual'],
      [file('board.pdf', 'application/pdf', Buffer.concat([pdf('3 x 5'), Buffer.from('\n3 0 obj\n<< /Type /Page >>\nendobj')])), 'pdfManual'],
      [file('board.txt', 'text/plain', new Uint8Array([0xea])), 'fileUnreadable'],
    ] as const
    for (const [source, issue] of cases) await expect(openWorkoutBoardFile(source)).resolves.toEqual({ kind: 'issue', issue })
  })
})
