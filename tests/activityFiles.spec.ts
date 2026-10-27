import { expect, test } from '@playwright/test'
import { openDemo } from './helpers'
import { detectActivityFile, haversineM, parseActivityFile, parseFit, parseGpx, parseTcx, reportFromFiles } from '../src/domain/activityFiles'
import { CURRENT_SCHEMA_VERSION, emptyData, parseStoredData } from '../src/lib/store/schema'

/**
 * Uhrdateien (FIT, GPX, TCX) → Aktivität (docs/laeufe.md, Stufe 2).
 *
 * Die FIT-Proben stammen aus GymCoach (lib/import/fit.test.ts, MIT): mit dem
 * offiziellen Garmin-FIT-SDK erzeugt und mit dessen Decoder geprüft — der
 * eigene Leser wird also an echten, normgerechten Bytes gemessen.
 */
const FIT = {
  // Lauf, 25 min, 5 km, Puls 150/175, Start 2026-03-15T09:00:00Z.
  running:
    'DgLYUlkAAAAuRklUmYtAAAAAAAUAAQIBAoQCAoQEBIYDBIwABP8AAAAQKRlE0gQAAEEAABIACP0EhgIEhgUBAgcEhggEhgkEhhABAhEBAgHsLhlEECkZRAFg4xYAYOMWACChBwCWr/Jq',
  // Rad, 60 min, 20 km, ohne Puls, Start 2025-12-01T07:30:00Z.
  cycling: 'DgLYUkoAAAAuRklU2JJAAAAAAAUAAQIBAoQCAoQEBIYDBIwABP8AAAD4949DCQAAAEEAABIABf0EhgIEhgUBAggEhgkEhgEIBpBD+PePQwKA7jYAgIQeAIKV',
  // Nur file_id, keine Session.
  noSession: 'DgLYUiMAAAAuRklUHtBAAAAAAAUAAQIBAoQCAoQEBIYDBIwABP8AAAAg18RDBQAAAANE',
  // Schwimmen, Puls 140/160.
  swimming:
    'DgLYUlIAAAAuRklU2DhAAAAAAAUAAQIBAoQCAoQEBIYDBIwABP8AAAAg18RDBQAAAEEAABIAB/0EhgIEhgUBAggEhgkEhhABAhEBAgEo3sRDINfEQwVAdxsA8EkCAIygYfw=',
}
const bytes = (b64: string) => new Uint8Array(Buffer.from(b64, 'base64'))
const NOW = Date.parse('2026-10-27T12:00:00Z')
const TZ = 'Europe/Berlin'

const gpx = (inner: string, type = 'running') =>
  `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"><trk><name>Morgenlauf &amp; Hügel</name><type>${type}</type><trkseg>${inner}</trkseg></trk></gpx>`
const pt = (lat: number, lon: number, time: string, hr?: number) =>
  `<trkpt lat="${lat}" lon="${lon}"><time>${time}</time>${hr != null ? `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${hr}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>` : ''}</trkpt>`
const RUN_GPX = gpx(
  pt(48.8566, 2.3522, '2026-06-10T07:30:00Z', 150) + pt(48.857, 2.3525, '2026-06-10T07:31:00Z', 152) + pt(48.8575, 2.3528, '2026-06-10T07:32:00Z', 158) + pt(48.858, 2.3531, '2026-06-10T07:33:00Z', 160),
)

const RUN_TCX = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
  <Activities>
    <Activity Sport="Running">
      <Id>2026-06-10T07:30:00.000Z</Id>
      <Lap StartTime="2026-06-10T07:30:00.000Z">
        <TotalTimeSeconds>900.0</TotalTimeSeconds>
        <DistanceMeters>2500.0</DistanceMeters>
        <Calories>180</Calories>
        <AverageHeartRateBpm><Value>150</Value></AverageHeartRateBpm>
        <MaximumHeartRateBpm><Value>165</Value></MaximumHeartRateBpm>
        <Track>
          <Trackpoint><Time>2026-06-10T07:30:01.000Z</Time><DistanceMeters>3.2</DistanceMeters><HeartRateBpm><Value>120</Value></HeartRateBpm></Trackpoint>
          <Trackpoint><Time>2026-06-10T07:44:59.000Z</Time><DistanceMeters>2499.0</DistanceMeters><HeartRateBpm><Value>190</Value></HeartRateBpm></Trackpoint>
        </Track>
      </Lap>
      <Lap StartTime="2026-06-10T07:47:00.000Z">
        <TotalTimeSeconds>300.0</TotalTimeSeconds>
        <DistanceMeters>800.0</DistanceMeters>
        <AverageHeartRateBpm><Value>170</Value></AverageHeartRateBpm>
        <Track>
          <Trackpoint><Time>2026-06-10T07:47:00.000Z</Time><DistanceMeters>2501.0</DistanceMeters></Trackpoint>
          <Trackpoint><Time>2026-06-10T07:52:00.000Z</Time><DistanceMeters>3300.0</DistanceMeters></Trackpoint>
        </Track>
      </Lap>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`

test.describe('Uhrdateien: FIT', () => {
  test('echter Lauf: Start, Strecke, Zeit, Puls, Tag in der Ortszeit', () => {
    const r = parseFit(bytes(FIT.running), TZ, NOW)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.activity).toMatchObject({ source: 'fit', sport: 'run', startedAt: '2026-03-15T09:00:00.000Z', day: '2026-03-15', hour: 10, distanceM: 5000, movingS: 1500, avgHr: 150, maxHr: 175 })
    expect(r.activity.id).toBe('fit:2026-03-15T09:00:00.000Z:run:5000')
  })

  test('Rad ohne Puls bleibt ohne Puls; Schwimmen wird erkannt', () => {
    const bike = parseFit(bytes(FIT.cycling), TZ, NOW)
    expect(bike.ok && bike.activity).toMatchObject({ sport: 'bike', distanceM: 20000, movingS: 3600, avgHr: null, maxHr: null })
    const swim = parseFit(bytes(FIT.swimming), TZ, NOW)
    expect(swim.ok && swim.activity).toMatchObject({ sport: 'swim', avgHr: 140, maxHr: 160 })
  })

  test('kaputt, abgeschnitten, ohne Session, falsche Prüfsumme', () => {
    expect(parseFit(bytes(FIT.noSession), TZ, NOW)).toEqual({ ok: false, error: 'no_activity' })
    const run = bytes(FIT.running)
    expect(parseFit(run.slice(0, 40), TZ, NOW).ok).toBe(false)
    const flipped = run.slice()
    flipped[30] ^= 0xff
    expect(parseFit(flipped, TZ, NOW)).toEqual({ ok: false, error: 'corrupt' })
    expect(parseFit(new Uint8Array(10), TZ, NOW).ok).toBe(false)
  })

  test('Startzeit in der Zukunft wird abgewiesen', () => {
    expect(parseFit(bytes(FIT.running), TZ, Date.parse('2020-01-01T00:00:00Z'))).toEqual({ ok: false, error: 'out_of_range' })
  })
})

test.describe('Uhrdateien: GPX', () => {
  test('Strecke aus den Punkten, Gesamtzeit, Puls, Name ohne Entitäten-Reste', () => {
    const r = parseGpx(RUN_GPX, TZ, NOW)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.activity).toMatchObject({ source: 'gpx', sport: 'run', elapsedS: 180, movingS: null, avgHr: 155, maxHr: 160, calories: null, elevM: null, name: 'Morgenlauf & Hügel' })
    expect(r.activity.distanceM).toBeGreaterThan(150)
    expect(r.activity.distanceM).toBeLessThan(200)
  })

  test('Haversine: Paris–London etwa 343 km', () => {
    expect(Math.round(haversineM(48.8566, 2.3522, 51.5074, -0.1278) / 1000)).toBe(344)
  })

  test('Angriffe: DOCTYPE/ENTITY, versteckte Deklaration, CDATA werden abgewiesen', () => {
    const bomb = `<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;">]><gpx>${RUN_GPX}</gpx>`
    expect(parseGpx(bomb, TZ, NOW)).toEqual({ ok: false, error: 'unsafe_xml' })
    expect(parseGpx(RUN_GPX.replace('<trk>', '<![CDATA[x]]><trk>'), TZ, NOW)).toEqual({ ok: false, error: 'unsafe_xml' })
    // Ein auskommentierter Track wird nicht gelesen.
    expect(parseGpx(gpx('').replace('<trk>', '<!-- <trk><trkseg>' + pt(1, 1, '2026-01-01T00:00:00Z') + '</trkseg></trk> --><trk>'), TZ, NOW).ok).toBe(false)
  })

  test('ohne Zeitstempel keine Dauer; Route ohne Track ist keine Aktivität', () => {
    expect(parseGpx(gpx('<trkpt lat="1" lon="1"></trkpt><trkpt lat="1.01" lon="1"></trkpt>'), TZ, NOW)).toEqual({ ok: false, error: 'no_time' })
    expect(parseGpx('<gpx><rte><rtept lat="1" lon="1"/></rte></gpx>', TZ, NOW)).toEqual({ ok: false, error: 'no_activity' })
  })
})

test.describe('Uhrdateien: TCX', () => {
  test('Summen aus den Runden, nicht aus den Trackpunkten; Gesamtzeit mit Pause', () => {
    const r = parseTcx(RUN_TCX, TZ, NOW)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.activity).toMatchObject({ source: 'tcx', sport: 'run', distanceM: 3300, movingS: 1200, calories: 180, maxHr: 165 })
    // Pulsmittel nach Rundendauer gewichtet: (150·900 + 170·300) / 1200 = 155.
    expect(r.activity.avgHr).toBe(155)
    // Erster bis letzter Trackpunkt: 07:30:01 bis 07:52:00.
    expect(r.activity.elapsedS).toBe(22 * 60 - 1)
  })

  test('DOCTYPE in TCX wird abgewiesen', () => {
    expect(parseTcx(RUN_TCX.replace('<?xml version="1.0" encoding="UTF-8"?>', '<?xml version="1.0"?><!DOCTYPE x SYSTEM "file:///etc/passwd">'), TZ, NOW)).toEqual({ ok: false, error: 'unsafe_xml' })
  })
})

test.describe('Uhrdateien: Erkennung und Vorschau', () => {
  test('Art aus Inhalt und Namen', () => {
    expect(detectActivityFile('x.bin', bytes(FIT.running))).toBe('fit')
    expect(detectActivityFile('lauf.gpx', new TextEncoder().encode('<?xml?>'))).toBe('gpx')
    expect(detectActivityFile('lauf.xml', new TextEncoder().encode(RUN_TCX))).toBe('tcx')
    expect(parseActivityFile('notiz.txt', new TextEncoder().encode('hallo'), TZ, NOW)).toEqual({ ok: false, error: 'unknown_format' })
  })

  test('viele Dateien: Doppelte zählen einmal, Fehler werden mit Namen gemeldet', () => {
    const fit = parseActivityFile('a.fit', bytes(FIT.running), TZ, NOW)
    const { report, failed } = reportFromFiles(
      [
        { name: 'a.fit', result: fit },
        { name: 'a-kopie.fit', result: fit },
        { name: 'b.fit', result: parseActivityFile('b.fit', bytes(FIT.cycling), TZ, NOW) },
        { name: 'kaputt.fit', result: parseActivityFile('kaputt.fit', bytes(FIT.noSession), TZ, NOW) },
      ],
      TZ,
    )
    expect(report.activities).toHaveLength(2)
    expect(report.source).toBe('fit')
    expect(report.countsBySport).toMatchObject({ run: 1, bike: 1 })
    expect(report.firstDay).toBe('2025-12-01')
    expect(failed).toEqual([{ name: 'kaputt.fit', error: 'no_activity' }])
  })
})

test.describe('Schema 43', () => {
  test('Bestand aus Version 42 lädt unverändert; Uhrdatei als Quelle ist gültig', () => {
    const old = { ...emptyData(), version: 42 } as any
    old.athletes[0].workouts = [{ id: 'w1', day: '2026-10-01', title: 'A', exercises: [{ id: 'e1', exerciseKey: 'back_squat', customName: '', sets: [{ id: 's1', weightKg: 100, reps: 5, rir: 2 }] }], durationMin: null, rpe: null, diarySessionId: null, note: '', createdAt: '2026-10-01T10:00:00.000Z', updatedAt: '2026-10-01T10:00:00.000Z' }]
    const { data, report } = parseStoredData(old)
    expect(report.migratedFrom).toBe(42)
    expect(data?.version).toBe(CURRENT_SCHEMA_VERSION)
    const set = data!.athletes[0].workouts[0].exercises[0].sets[0]
    expect(set.kind).toBeUndefined()
    expect(data!.athletes[0].workouts[0].origin).toBeUndefined()

    const fit = parseActivityFile('a.fit', bytes(FIT.running), TZ, NOW)
    const withFile = emptyData() as any
    withFile.athletes[0].activities = [fit.ok && fit.activity]
    withFile.athletes[0].workouts = [{ ...old.athletes[0].workouts[0], origin: 'hevy', exercises: [{ ...old.athletes[0].workouts[0].exercises[0], sets: [{ id: 's1', weightKg: 60, reps: 8, rir: null, kind: 'warmup' }] }] }]
    const parsed = parseStoredData(withFile)
    expect(parsed.data?.athletes[0].activities[0].source).toBe('fit')
    expect(parsed.data?.athletes[0].workouts[0].exercises[0].sets[0].kind).toBe('warmup')
  })
})

test.describe('Uhrdateien: Bildschirm', () => {
  test('GPX und FIT wählen → Vorschau → Übernehmen', async ({ page }) => {
    await openDemo(page)
    await page.goto('/analyse/laeufe', { waitUntil: 'domcontentloaded' })
    await page.getByTestId('runs-file').setInputFiles([
      { name: 'lauf.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(RUN_GPX) },
      { name: 'rad.fit', mimeType: 'application/octet-stream', buffer: Buffer.from(bytes(FIT.cycling)) },
      { name: 'leer.fit', mimeType: 'application/octet-stream', buffer: Buffer.from(bytes(FIT.noSession)) },
    ])
    await expect(page.getByTestId('runs-preview')).toBeVisible()
    await expect(page.getByTestId('runs-source')).toContainText('Dateien der Uhr')
    await expect(page.getByTestId('runs-failed')).toContainText('leer.fit')
    await expect(page.getByTestId('runs-columns')).toHaveCount(0)
    await page.getByTestId('runs-apply').click()
    await expect(page.getByTestId('runs-added')).toBeVisible()
  })
})
