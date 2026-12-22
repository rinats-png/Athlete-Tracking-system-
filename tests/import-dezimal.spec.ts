import { expect, test } from '@playwright/test'
import { parseActivityExport, readNumber, replacedActivities, possibleDuplicates, alignIds } from '../src/domain/activityImport'
import { openDemo } from './helpers'

const csv = (distances: string[], sep = ';') =>
  [
    ['Datum', 'Aktivitätstyp', 'Titel', 'Distanz', 'Zeit'].join(sep),
    ...distances.map((d, i) => [`2026-12-0${i + 1} 08:00:00`, 'Laufen', `L${i}`, sep === ',' ? `"${d}"` : d, '00:40:00'].join(sep)),
  ].join('\n')
const metres = (text: string, decimal?: ',' | '.') => parseActivityExport(text, 'Europe/Berlin', decimal)!.activities.map((a) => a.distanceM)

test('das Trennzeichen kommt aus der Spalte, nicht aus dem einzelnen Wert', () => {
  expect(metres(csv(['10,02', '5,125', '0,850']))).toEqual([10020, 5125, 850])
  expect(metres(csv(['10,02', '8,41', '5,125', '6,30', '7,77']))).toEqual([10020, 8410, 5125, 6300, 7770])
  expect(readNumber('0,850')).toBe(0.85)
  // Englisch mit Tausenderkomma in Metern bleibt, was es war.
  expect(metres(csv(['1,500', '12,000.5'], ','))).toEqual([1500, 12001])
})

test('bleibt es mehrdeutig, wird gefragt', () => {
  const report = parseActivityExport(csv(['1,500', '400']), 'Europe/Berlin')!
  expect(report.ambiguousNumber).toBe('1,500')
  expect(metres(csv(['1,500', '400']), '.')).toEqual([1500, 400])
  expect(parseActivityExport(csv(['1,500', '400']), 'Europe/Berlin', ',')!.ambiguousNumber).toBeNull()
  // Ob km oder Meter: dieselbe Strecke, also keine Frage.
  expect(parseActivityExport(csv(['5,125', '6,250']), 'Europe/Berlin')!.ambiguousNumber).toBeNull()
  expect(metres(csv(['5,125', '6,250']))).toEqual([5125, 6250])
  expect(parseActivityExport(csv(['10,02', '5,125']), 'Europe/Berlin')!.ambiguousNumber).toBeNull()
})

test('unplausible Strecken und Tempi werden gezählt', () => {
  expect(parseActivityExport(csv(['650', '720']), 'Europe/Berlin')!.implausible).toBe(0) // Meter
  expect(parseActivityExport(csv(['8,4', '650,0']), 'Europe/Berlin')!.implausible).toBe(1)
  expect(parseActivityExport(csv(['10,02', '8,41']), 'Europe/Berlin')!.implausible).toBe(0)
})

test('ersetzt wird nur dieselbe Einheit, eins zu eins', () => {
  const day = (rows: string[]) => parseActivityExport(['Datum;Aktivitätstyp;Titel;Distanz;Zeit', ...rows.map((r) => `2026-12-01;Laufen;${r}`)].join('\n'), 'Europe/Berlin')!.activities
  // Ohne Uhrzeit beginnen alle um Mitternacht: eine dritte Einheit verdrängt keine.
  const zwei = day(['morgens;5,0;00:30:00', 'abends;8,0;00:45:00'])
  expect(replacedActivities(zwei, day(['mittags;3,0;00:20:00']))).toEqual([])
  // Gleiche Einheit, Trennzeichen anders gelesen (Faktor 1000): genau sie.
  expect(replacedActivities(zwei, day(['abends;0,008;00:45:00'])).map((a) => a.name)).toEqual(['abends'])
  // Eine andere Strecke ist eine andere Einheit, auch bei gleichem Titel und gleicher Dauer.
  expect(replacedActivities(zwei, day(['abends;3,0;00:45:00']))).toEqual([])
  // Falsch gelesen über 1000 km liegt leer im Bestand: die richtige Lesung ersetzt sie.
  // Ohne gespeicherte Strecke wird nie ersetzt, mit oder ohne Uhrzeit: beide bleiben, als mögliche Dublette.
  const leer = zwei.map((a) => ({ ...a, id: `alt-${a.name}`, distanceM: null }))
  expect(replacedActivities(leer, day(['abends;8,0;00:45:00']))).toEqual([])
  expect(possibleDuplicates(leer, day(['abends;8,0;00:45:00'])).map((a) => a.name)).toEqual(['abends'])
  const uhr = (rows: string[]) => parseActivityExport(['Datum;Aktivitätstyp;Titel;Distanz;Zeit', ...rows.map((r) => `2026-12-01 08:00:00;Laufen;${r}`)].join('\n'), 'Europe/Berlin')!.activities
  const alt = uhr(['abends;8,0;00:45:00']).map((a) => ({ ...a, id: 'alt', distanceM: null }))
  expect(replacedActivities(alt, uhr(['abends;8,0;00:45:00']))).toEqual([])
  // Strava ohne Uhrzeit: in Berlin ergibt das Stunde 1 statt 0 und darf trotzdem nichts entfernen.
  const strava = parseActivityExport('Activity ID,Activity Date,Activity Type,Activity Name,Distance,Elapsed Time\n,2026-12-01,Run,abends,8.0,2700', 'Europe/Berlin')!.activities
  expect(replacedActivities(strava.map((a) => ({ ...a, id: 'alt', distanceM: null })), strava)).toEqual([])
  // Gerätedatei (Startzeit auf die Sekunde): jede neu gelesene Fassung ersetzt, auch mit kürzerer Strecke.
  const gpx = (a: (typeof zwei)[number], distanceM: number) => ({ ...a, source: 'gpx' as const, id: `g${distanceM}`, distanceM })
  expect(replacedActivities([gpx(zwei[0], 20237)], [gpx(zwei[0], 222)]).map((a) => a.id)).toEqual(['g20237'])
  // Zwei gleiche alte: nicht eindeutig, nichts.
  expect(replacedActivities([...day(['x;5,0;00:30:00']), ...day(['x;6,0;00:30:00'])], day(['x;7,0;00:30:00']))).toEqual([])
  // Was wieder in der Datei steht, bleibt.
  expect(replacedActivities(day(['x;5,0;00:30:00']), day(['x;5,0;00:30:00', 'x;6,0;00:30:00']))).toEqual([])
})

const stored = (page: import('@playwright/test').Page) =>
  page.evaluate(() =>
    (JSON.parse(localStorage.getItem('kydon.data.v1') ?? '{}').athletes as { activities: { distanceM: number }[] }[]).flatMap((a) => a.activities.map((x) => x.distanceM)),
  )
const upload = (page: import('@playwright/test').Page, text: string) =>
  page.getByTestId('runs-file').setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(text, 'utf-8') })

test('Athletenwechsel verwirft Vorschau und Löschbestätigung', async ({ page }) => {
  await openDemo(page)
  await page.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('kydon.data.v1')!)
    const next = { ...store.athletes[0], id: 'berta', name: 'Berta Zweite', profile: { ...store.athletes[0].profile, name: 'Berta Zweite' }, activities: [] }
    localStorage.setItem('kydon.data.v1', JSON.stringify({ ...store, role: 'coach', athletes: [...store.athletes, next] }))
  })
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  await upload(page, csv(['5,0']))
  await page.getByTestId('runs-apply').click()
  await page.getByRole('button', { name: 'Importierte Einheiten löschen' }).click()
  await upload(page, csv(['6,0']))
  await expect(page.getByTestId('runs-preview')).toBeVisible()
  await page.locator('header button[aria-haspopup=listbox]').click()
  await page.getByRole('option', { name: /Berta Zweite/ }).click()
  await expect(page.getByTestId('runs-preview')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Ja, alle löschen' })).toHaveCount(0)
})

test('Vorschau fragt bei Mehrdeutigkeit, warnt und ersetzt falsch gelesene Einheiten', async ({ page }) => {
  await openDemo(page)
  await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
  await upload(page, csv(['1,500', '400']))
  await expect(page.getByTestId('runs-apply')).toBeDisabled()
  await page.getByTestId('runs-decimal-comma').click() // 400 wird so zu 400 km
  await expect(page.getByTestId('runs-apply')).toBeEnabled()
  await page.getByTestId('runs-apply').click()
  await expect.poll(() => stored(page)).toEqual([1500, 400000])
  await expect(page.getByTestId('runs-suspicious')).toBeVisible()

  await upload(page, csv(['1,500', '400']))
  await page.getByTestId('runs-decimal-dot').click()
  await expect(page.getByTestId('runs-replaced')).toBeVisible()
  await page.getByTestId('runs-apply').click()
  await expect.poll(() => stored(page)).toEqual([1500, 400])
  await expect(page.getByTestId('runs-suspicious')).toHaveCount(0)
})

test('zwei Läufe gleicher Strecke am selben Tag ohne Uhrzeit bleiben beide, auch in zwei Importen', () => {
  const day = (rows: string[]) => parseActivityExport(['Datum;Aktivitätstyp;Titel;Distanz;Zeit', ...rows.map((r) => `2026-12-01;Laufen;${r}`)].join('\n'), 'Europe/Berlin')!.activities
  const beide = day(['morgens;8,0;00:45:00', 'abends;8,0;00:47:00'])
  expect(beide.map((a) => a.name).sort()).toEqual(['abends', 'morgens'])
  expect(new Set(beide.map((a) => a.id)).size).toBe(2)
  // Der zweite kommt später: eigene Kennung, nichts wird ersetzt.
  const erst = day(['morgens;8,0;00:45:00'])
  const spaeter = alignIds(erst, day(['abends;8,0;00:47:00']))
  expect(spaeter[0].id).not.toBe(erst[0].id)
  expect(replacedActivities(erst, spaeter)).toEqual([])
  // «00:00:00» ist keine Uhrzeit.
  const null0 = parseActivityExport('Datum;Aktivitätstyp;Titel;Distanz;Zeit\n2026-12-01 00:00:00;Laufen;morgens;8,0;00:45:00\n2026-12-01 00:00:00;Laufen;abends;8,0;00:47:00', 'Europe/Berlin')!.activities
  expect(null0).toHaveLength(2)
  // Bestand mit der alten, kurzen Kennung: derselbe Lauf wird wiedererkannt.
  const alt = erst.map((a) => ({ ...a, id: a.id.split('~')[0] }))
  expect(alignIds(alt, day(['morgens;8,0;00:45:00']))[0].id).toBe(alt[0].id)
})
