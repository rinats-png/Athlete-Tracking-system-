import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { escapeField, stripGuards } from '../src/lib/export/csv'
import { parseCsv, previewImport, suggestRoles } from '../src/lib/csvImport'
import { protocolToCsv, runsToCsv, type DeviceCheckRun } from '../src/lib/camera/deviceCheck'
import { openDemo, openGuest } from './helpers'

/**
 * Unabhängige Abnahme A11: CSV-Formelschutz und verlustfreies Wiedereinlesen.
 * CSV gibt die App an drei Stellen aus: Bericht (`resultsToCsv`), Prüfmodus
 * Läufe (`runsToCsv`) und Prüfablauf (`protocolToCsv`). `biometricsToCsv`
 * hat keinen Aufruf in der Oberfläche.
 */
const SHOTS = '/tmp/claude-0/s/479909395648/scratchpad/bilder/A11'

/** Gegenprobe mit eigenem Parser (RFC 4180), nicht mit dem der App. */
function rfc(text: string, delimiter = ','): string[][] {
  const rows: string[][] = [[]]
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"' && field === '') quoted = true
    else if (c === delimiter) { rows.at(-1)!.push(field); field = '' }
    else if (c === '\n' || (c === '\r' && text[i + 1] === '\n')) {
      if (c === '\r') i++
      rows.at(-1)!.push(field)
      field = ''
      rows.push([])
    } else field += c
  }
  rows.at(-1)!.push(field)
  return rows
}
/** Was ein Tabellenprogramm als Formel lesen könnte. */
const FORMULA = /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/

const HOSTILE = [
  '=1+1', '+49 30', '-cmd|x', '@SUM(A1)', '\t=1', '\r=1', '\n=1', '＝1', '＋1', '－1', '＠x', ' =1', '   -1', '\u00a0=1', '\u3000+1',
  '=HYPERLINK("http://x.invalid";"a")', '"=1"', 'a"b', 'a;b', 'a,b', 'a\nb', 'a\r\nb', '=a\n=b', "'schon", "'=schon",
]

test.describe('A11 Fachlogik', () => {
  test('jeder gefährliche Text kommt entschärft und sonst unverändert an; drei Runden hängen nichts doppelt an', () => {
    for (const s of HOSTILE) {
      let value = s
      for (let round = 0; round < 3; round++) {
        const cells = rfc(`${escapeField(value)},1`)
        expect(cells, JSON.stringify(s)).toHaveLength(1)
        expect(cells[0], JSON.stringify(s)).toHaveLength(2)
        const read = cells[0][0]
        expect(FORMULA.test(read), JSON.stringify(s)).toBe(false)
        // Was das Programm anzeigt, trägt den Schutz; der eigene Import nimmt ihn wieder ab.
        expect(stripGuards(read), `${JSON.stringify(s)} Runde ${round + 1}`).toBe(s)
        value = stripGuards(read)
      }
    }
  })

  test('Zahlen, auch negative, bleiben Zahlen', () => {
    for (const n of [-12.5, -1, 0, 3.25, -1e-7, 1e21]) expect(escapeField(n)).toBe(String(n))
  })

  test('Lesen mit Semikolon als Trennzeichen (Tabellenprogramm mit deutschem Gebietsschema): keine Zelle beginnt als Formel', () => {
    for (const text of [...HOSTILE, 'Text;=1+1;Ende', 'a;  +1', 'a;"=1"', 'a\t=1', 'a\n=1']) {
      const cells = rfc(`id,${escapeField(text)},2`, ';').flat()
      expect(cells.filter((c) => FORMULA.test(c)), JSON.stringify(text)).toEqual([])
    }
  })

  /** Kurze Zufallstexte aus Formelzeichen, Trennern, Anführungszeichen und Leerzeichen; fester Startwert. */
  const zufallstexte = () => {
    let seed = 20261222
    const zufall = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
    const zeichen = ['=', '+', '-', '@', '＝', ';', '\t', '\n', '\r', '"', "'", ' ', '\u00a0', ',', 'a', '1']
    return Array.from({ length: 20_000 }, () => Array.from({ length: 1 + Math.floor(zufall() * 8) }, () => zeichen[Math.floor(zufall() * zeichen.length)]).join(''))
  }
  /** Der Text beginnt schon selbst mit Apostroph und Formelzeichen (A11-5). */
  const SCHON_GESCHUETZT = /^'(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/
  const verlust = (texte: string[]) => texte.filter((t) => stripGuards(rfc(`id,${escapeField(t)},2`)[0][1]) !== t).map((t) => JSON.stringify(t))

  test('20 000 Zufallstexte: an Komma, Semikolon und Tabulator getrennt keine Formelzelle, der Import liest den Text unverändert', () => {
    // Auch ein einzelner Wagenrücklauf kann eine neue Zeile beginnen; Leerzeichen davor zählen mit.
    const STRENG = /^[^\S\t\r\n]*[=+\-@＝＋－＠]/
    const texte = zufallstexte()
    const offen = texte.filter((t) => [',', ';', '\t'].some((trenner) => rfc(`id,${escapeField(t)},2`, trenner).flat().flatMap((c) => c.split(/[\r\n]/)).some((c) => STRENG.test(c))))
    expect(offen.slice(0, 10).map((t) => JSON.stringify(t))).toEqual([])
    expect(verlust(texte.filter((t) => !SCHON_GESCHUETZT.test(t))).slice(0, 10)).toEqual([])
  })

  test('A11-5: ein Text, der selbst mit Apostroph und Formelzeichen beginnt, kommt unverändert zurück', () => {
    test.fail(true, 'Mangel A11-5: «\'=schon» wird beim Wiedereinlesen zu «=schon»')
    expect(verlust(["'=schon", "'+49 30", "'-5 °C", "'@Name"])).toEqual([])
  })

  test('der Schutz ist eindeutig umkehrbar, auch wenn der Text selbst schon einen Apostroph dort trägt', () => {
    for (const text of ['a;=1', "a;'=1", "a;''=1", "a; '=1", 'a;=1;+2', "=a;'@b", "x\n'-1", "a;'b", "'schon"]) {
      expect(stripGuards(rfc(`${escapeField(text)},1`)[0][0]), JSON.stringify(text)).toBe(text)
    }
  })

  test('Prüfmodus Läufe: Texte entschärft, negative Zählfehler bleiben Zahlen', () => {
    const run = {
      id: 'r1', startedAt: '2026-10-01T10:00:00.000Z', origin: '=origin', appVersion: '@v', build: { trainingPlan: '+x' },
      exercise: { ruleId: 'rule', exerciseId: 'ex', name: '=HYPERLINK("http://x.invalid")', view: '-v' },
      protocol: { targetReps: 10, light: null, distanceM: null, note: '\t=1;"a"\nb' },
      reference: { method: 'manual', reps: 10 },
      result: { status: 'done', abortStage: null, autoReps: 8, shownReps: 8, countError: -2 },
      device: { platform: '＝p', osVersion: ' =o', model: '＠m', browser: '＋b', browserVersion: '－1', standalone: false },
      camera: null,
      pipeline: { pose: null, loop: null, timeBase: null, worker: false, throttled: false },
      telemetry: { reps: [], adjust: -1, errors: [{ code: '=E', message: 'x' }] },
      raw: null,
    } as unknown as DeviceCheckRun
    const [head, row] = rfc(runsToCsv([run]))
    const at = (name: string) => row[head.indexOf(name)]
    expect([at('count_error'), at('manual_adjust')]).toEqual(['-2', '-1'])
    expect(stripGuards(at('note'))).toBe(`\t=1;"a"\nb`)
    expect(stripGuards(at('exercise_name'))).toBe(`=HYPERLINK("http://x.invalid")`)
    expect(row.filter((c) => FORMULA.test(c) && !/^-\d+(\.\d+)?$/.test(c))).toEqual([])
    expect(row).toHaveLength(head.length)
    expect(typeof protocolToCsv).toBe('function')
  })
})

/* ---------- Oberfläche ---------- */

const athlete = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('kydon.data.v1') as string).athletes[0])
const patch = (page: Page, fn: string, arg: unknown = null) =>
  page.evaluate(([source, value]) => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1') as string)
    new Function('a', 'v', source as string)(store.athletes[0], value)
    localStorage.setItem('kydon.data.v1', JSON.stringify(store))
  }, [fn, arg] as const)

async function setLocale(page: Page, lang: string) {
  await page.evaluate((l) => localStorage.setItem('kydon.locale', l), lang)
}

async function downloadReport(page: Page): Promise<string> {
  await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
  const button = page.getByRole('button', { name: /CSV/i })
  const download = page.waitForEvent('download')
  await button.click()
  return readFileSync((await (await download).path())!, 'utf8')
}

const table = (csv: string) => {
  const [head, ...rows] = rfc(csv)
  return { head, rows: rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])) as Record<string, string>), widths: rows.map((r) => r.length) }
}

/** Werte über den Importweg der App übernehmen; Spalten von Hand zuordnen. */
async function importCsv(page: Page, csv: string, roles: Record<string, string>) {
  await page.goto('/profil/import', { waitUntil: 'domcontentloaded' })
  await page.locator('input[type="file"]').setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') })
  await expect(page.locator('select').last()).toBeVisible()
  const headers = parseCsv(csv)!.headers
  const selects = page.locator('ul select')
  for (const [name, role] of Object.entries(roles)) await selects.nth(headers.indexOf(name)).selectOption(role)
}
const applyImport = async (page: Page) => {
  await page.getByRole('button', { name: /übernehmen|importieren|import/i }).last().click()
  await expect(page.getByRole('status')).toBeVisible()
}
const values = async (page: Page) =>
  ((await athlete(page)).results as { testSlug: string; performedAt: string; score: number }[]).map((r) => [r.testSlug, r.performedAt.slice(0, 10), r.score]).sort()

const BJ = 'standing_broad_jump'
const SOURCE = `Datum;Weitsprung\n01.05.2026;2,35\n02.05.2026;2,4\n03.06.2026;1,05`

test.describe('A11 Oberfläche', () => {
  test('Bericht-CSV in Deutsch und Englisch: Zahlen mit Punkt, Texte entschärft, keine Zeile und kein Zeichen verloren', async ({ page }) => {
    await openGuest(page)
    await importCsv(page, SOURCE, { Datum: 'date', Weitsprung: BJ })
    await applyImport(page)
    expect((await athlete(page)).results).toHaveLength(3)
    const notes = ['=1+1;"x"\n@zweite Zeile', '  -minus, mit Komma', '＝voll\tTab']
    await patch(
      page,
      `a.results.forEach((r, i) => { r.notes = v[i]; r.protocol = { version: null, method: null, tester: ['=Tester', '+Tester', '@Tester'][i], deviation: ['-ab', '\\n=ab', '＋ab'][i], abortReason: '－grund', invalidAttempts: [{ index: 0, reason: '=falsch;"a"' }] }; r.assessmentId = 'as1' })
       a.assessments = [{ id: 'as1', performedOn: '2026-05-01', title: '=Titel;Ort', status: 'completed', createdAt: '2026-05-01T12:00:00.000Z', updatedAt: '2026-05-01T12:00:00.000Z' }]
       a.profile.firstName = '=Vorname'; a.profile.name = '=Name'`,
      notes,
    )
    const files: Record<string, string> = {}
    for (const lang of ['de', 'en']) {
      await setLocale(page, lang)
      files[lang] = await downloadReport(page)
      const t = table(files[lang])
      expect(t.rows, lang).toHaveLength(3)
      expect(t.widths.every((w) => w === t.head.length), lang).toBe(true)
      expect(t.rows.map((r) => r.primary_value).sort(), lang).toEqual(['1.05', '2.35', '2.4'])
      expect(t.rows.map((r) => stripGuards(r.notes)).sort(), lang).toEqual([...notes].sort())
      expect(t.rows.map((r) => stripGuards(r.tester)).sort(), lang).toEqual(['+Tester', '=Tester', '@Tester'])
      expect(t.rows.map((r) => stripGuards(r.assessment_title)), lang).toEqual(Array(3).fill('=Titel;Ort'))
      expect(t.rows.flatMap((r) => Object.values(r)).filter((c) => FORMULA.test(c)), lang).toEqual([])
      expect(files[lang], lang).not.toContain('=Vorname')
    }
    const numeric = (csv: string) => table(csv).rows.map((r) => [r.primary_value, r.percentile, r.body_weight_kg, r.age_years, r.performed_at])
    expect(numeric(files.de)).toEqual(numeric(files.en))
    await page.goto('/bericht', { waitUntil: 'domcontentloaded' })
    await page.screenshot({ path: `${SHOTS}/bericht.png` })
  })

  test('drei Runden Export und Wiedereinlesen: Tag, Test und Wert unverändert, nichts doppelt', async ({ page }) => {
    test.setTimeout(90_000)
    await openGuest(page)
    await importCsv(page, SOURCE, { Datum: 'date', Weitsprung: BJ })
    await applyImport(page)
    const soll = await values(page)
    expect(soll).toHaveLength(3)
    for (const lang of ['de', 'en', 'de']) {
      await setLocale(page, lang)
      const csv = await downloadReport(page)
      await patch(page, 'a.results = []')
      await importCsv(page, csv, { performed_at: 'date', primary_value: BJ })
      await applyImport(page)
      expect(await values(page), lang).toEqual(soll)
      expect(((await athlete(page)).results as { notes?: string }[]).every((r) => !String(r.notes).startsWith("'"))).toBe(true)
    }
  })

  test('die eigene Bericht-CSV wird beim Einlesen ohne Handzuordnung erkannt', async ({ page }) => {
    await openGuest(page)
    await importCsv(page, SOURCE, { Datum: 'date', Weitsprung: BJ })
    await applyImport(page)
    const csv = await downloadReport(page)
    await importCsv(page, csv, {})
    await expect(page.getByRole('button', { name: /übernehmen|importieren|import/i }).last()).toBeEnabled({ timeout: 3000 })
  })

  test('Notizen eines Ergebnisses überstehen Export und Wiedereinlesen', async ({ page }) => {
    await openGuest(page)
    await importCsv(page, SOURCE, { Datum: 'date', Weitsprung: BJ })
    await applyImport(page)
    await patch(page, `a.results.forEach((r) => { r.notes = 'Halle 2, nasser Boden' })`)
    const csv = await downloadReport(page)
    await patch(page, 'a.results = []')
    await importCsv(page, csv, { performed_at: 'date', primary_value: BJ })
    await applyImport(page)
    expect((await athlete(page)).results[0].notes).toBe('Halle 2, nasser Boden')
  })

  test('Tabelle mit Zeilenumbruch in einer Zelle: kein Wert geht verloren', async ({ page }) => {
    await openGuest(page)
    const csv = 'Datum;Weitsprung;Notiz;Weitsprung 2\n01.05.2026;2,35;"Zeile 1\nZeile 2";2,5\n'
    await importCsv(page, csv, { Datum: 'date', Weitsprung: BJ, 'Weitsprung 2': BJ })
    await page.screenshot({ path: `${SHOTS}/import-zeilenumbruch.png`, fullPage: true })
    await applyImport(page)
    expect((await values(page)).map((v) => v[2])).toEqual([2.35, 2.5])
  })

  test('Prüfablauf-CSV über die Oberfläche: Notiz entschärft und unverändert', async ({ page }) => {
    await openDemo(page)
    await page.goto('/profil/pruefmodus', { waitUntil: 'domcontentloaded' })
    const note = '=1+1;"a"\n-zweite'
    await page.getByTestId('guided-note').fill(note)
    await page.getByTestId('guided-note').blur()
    const download = page.waitForEvent('download')
    await page.getByTestId('guided').getByRole('button', { name: /CSV/i }).click()
    const t = table(readFileSync((await (await download).path())!, 'utf8'))
    expect(t.rows.length).toBeGreaterThan(5)
    expect(t.widths.every((w) => w === t.head.length)).toBe(true)
    expect(t.rows.map((r) => stripGuards(r.note))).toContain(note)
    expect(t.rows.flatMap((r) => Object.values(r)).filter((c) => FORMULA.test(c))).toEqual([])
  })
})

test('Lesen: Anführungszeichen mitten im Text oder ohne Gegenstück verschluckt keine Zeilen', () => {
  expect(parseCsv('a;b\r\n5" Hantel;1\r\n"offen;2\r\nx;3')!.rows).toEqual([['5" Hantel', '1'], ['"offen', '2'], ['x', '3']])
})

test('Langformat: die Messvariante kommt beim Wiedereinlesen mit, Unbekanntes wird nicht geraten', () => {
  const table = parseCsv(
    'test_slug,performed_at,primary_value,measurement_variant\n' +
      'grip_strength,2026-03-01,45,posture=seated;bodySide=left\n' +
      'grip_strength,2026-03-02,46,posture=liegend;unsinn=1\n',
  )!
  const rows = previewImport(table, suggestRoles(table.headers)).rows
  expect(rows.map((r) => r.variants)).toEqual([{ posture: 1 }, undefined])
})

test('A11-5: eigene Apostrophe vor einem Formelzeichen bleiben erhalten', () => {
  for (const value of ["'=schon", "''+x", "' =a", '=a', "'kein Zeichen"]) {
    const field = escapeField(value)
    const bare = field.startsWith('"') ? field.slice(1, -1).replace(/""/g, '"') : field
    expect(stripGuards(bare), value).toBe(value)
    if (/^'*\s*[=+\-@]/.test(value)) expect(bare.startsWith("'"), value).toBe(true)
  }
})
