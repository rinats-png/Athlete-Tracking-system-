import { expect, test } from '@playwright/test'
import { FOREIGN, LISTS, dayFields, enter, listsOfRow, rowPayload, type DayLists } from '../src/domain/syncDay'
import type { Entry } from '../src/domain/syncRecords'
import { canonicalJson } from '../src/domain/fingerprint'
import { hatPostgres, startePostgres, type Postgres } from './lokalesPostgres'
import { dayTrigger, type SeriesVersion } from './tagesAusloeser'

/**
 * Der Auslöser `athlete_series_tagesregel` in einem echten, eigens gestarteten Postgres. Zuerst einzelne Regeln, dann
 * gewürfelte Schreibvorgänge: Jede Zeile muss genau so aussehen, wie das Gegenstück in `tagesAusloeser.ts` sagt. Damit gilt
 * auch für die echte Datenbank, was das Modell (`tagesregel-modell.spec.ts`) durchgerechnet hat.
 */
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const MIGRATIONEN = ['20260921120000_athlete_series.sql', '20261011100000_document_tombstones.sql', '20261013100000_sensitive_consents.sql', '20261222100000_sync_revisions.sql', '20261222130000_consent_cleared.sql', '20261223100000_series_day_lists.sql']
const TAG = '2026-12-01'

let pg: Postgres
test.describe.configure({ mode: 'serial' })
test.skip(!hatPostgres, 'kein Postgres auf diesem Rechner')
test.beforeAll(() => {
  if (!hatPostgres) return
  pg = startePostgres(MIGRATIONEN)
  pg.sql(`insert into auth.users values ('${A}'), ('${B}');`)
})
test.afterAll(() => pg?.ende())

const q = (v: unknown) => `'${(typeof v === 'string' ? v : JSON.stringify(v)).replace(/'/g, "''")}'`
/** Wie ein angemeldetes Konto über die Schnittstelle: als Rolle `authenticated`, mit Zeilenschutz. */
const alsNutzer = (sql: string, user = A) => `select set_config('request.jwt.claim.sub', '${user}', false) \\g /dev/null\nset role authenticated;\n${sql}\nreset role;`
const zeig = (id: string) => `select json_build_object('payload', payload, 'deleted', deleted_at is not null, 'device', device_id, 'revision', revision, 'version', schema_version) from public.athlete_series where owner_id = '${A}' and entry_id = '${id}';`
/** Die ausgelieferte App: ganze Nutzlast, ohne Bedingung. */
const altSchreibt = (id: string, payload: Entry, geraet: string) => `insert into public.athlete_series (owner_id, athlete_id, kind, entry_id, day, payload, device_id, deleted_at) values ('${A}', 'athlete-1', 'diary', '${id}', '${TAG}', ${q(payload)}, '${geraet}', null)
  on conflict (owner_id, athlete_id, kind, entry_id) do update set owner_id = excluded.owner_id, athlete_id = excluded.athlete_id, kind = excluded.kind, entry_id = excluded.entry_id, day = excluded.day, payload = excluded.payload, device_id = excluded.device_id, deleted_at = excluded.deleted_at;`
const altLoescht = (id: string, geraet: string) => `update public.athlete_series set deleted_at = now(), device_id = '${geraet}' where owner_id = '${A}' and athlete_id = 'athlete-1' and kind = 'diary' and entry_id = '${id}';`
/** Die neue App über `push_series`, gegen die Revision, die gerade dort steht. */
const neuSchreibt = (id: string, payload: Entry | null, geraet: string) => `select public.push_series('${A}', jsonb_build_array(jsonb_build_object('athlete_id', 'athlete-1', 'kind', 'diary', 'entry_id', '${id}', 'deleted', ${payload === null}, 'day', '${TAG}', 'payload', ${q(payload ?? {})}::jsonb, 'device_id', '${geraet}', 'schema_version', 54,
  'expected', (select revision from public.athlete_series where owner_id = '${A}' and entry_id = '${id}')))) \\g /dev/null`

const lies = (out: string) => JSON.parse(out.trim().split('\n').at(-1)!) as SeriesVersion & { version: number }
const tag = (id: string, felder: Entry, stand = 1): Entry => ({ id, day: TAG, weightKg: null, sleepHours: null, sleepQuality: null, energy: null, stress: null, soreness: null, steps: null, adherence: null, sessions: [], note: '', createdAt: '2026-12-01T06:00:00.000Z', updatedAt: `2026-12-01T06:00:${String(stand).padStart(2, '0')}.000Z`, ...felder })
const lebt = (row: SeriesVersion, key: string) => ((row.payload[LISTS] as DayLists)[key]?.live ?? []).map((e) => e.v)

test('eine Zeile der neuen App bleibt, wie sie ist', () => {
  const l = enter({}, 'weightKg', 71, [], 'e1')
  const row = lies(pg.sql(alsNutzer(neuSchreibt('n1', rowPayload(l, tag('n1', { weightKg: 71 })), 'a') + '\n' + zeig('n1'))))
  expect(row.payload[LISTS]).toEqual({ weightKg: { live: [{ id: 'e1', v: 71 }], over: [] } })
  expect(row.payload[FOREIGN]).toBeUndefined()
})

test('die alte App schreibt darüber: beide Werte stehen da, auch beim upsert', () => {
  const row = lies(pg.sql(alsNutzer(altSchreibt('n1', tag('n1', { weightKg: 72 }, 2), 'alt') + zeig('n1'))))
  expect(lebt(row, 'weightKg')).toEqual([71, 72])
  expect(row.payload.weightKg).toBe(72)
  expect(row.payload[FOREIGN]).toBe(true)
})

test('dieselbe alte App ändert weiter: nur ihr letzter Eintrag ist ersetzt', () => {
  const row = lies(pg.sql(alsNutzer(altSchreibt('n1', tag('n1', { weightKg: 73 }, 3), 'alt') + zeig('n1'))))
  expect(lebt(row, 'weightKg')).toEqual([71, 73])
})

test('die alte App löscht den Tag: er bleibt als geleerter Tag stehen', () => {
  const row = lies(pg.sql(alsNutzer(altLoescht('n1', 'alt') + zeig('n1'))))
  expect(row.deleted).toBe(false)
  expect(lebt(row, 'weightKg')).toEqual([71, null])
})

test('die neue App löscht eine Zeile, und der Grabstein einer Person leert sie: beides unberührt', () => {
  expect(lies(pg.sql(alsNutzer(neuSchreibt('n1', null, 'a') + '\n' + zeig('n1'))))).toMatchObject({ deleted: true, payload: {} })
  const row = lies(pg.sql(alsNutzer(`insert into public.athlete_documents (owner_id, athlete_id, schema_version, document) values ('${A}', 'athlete-1', 50, '{}');` + altSchreibt('p1', tag('p1', { weightKg: 70 }), 'alt') + `update public.athlete_documents set deleted_at = now() where athlete_id = 'athlete-1';` + zeig('p1'))))
  expect(row).toMatchObject({ deleted: true, payload: {} })
  pg.sql(`delete from public.athlete_documents;`)
})

test('widerrufen: die alte App bringt keine gesundheitsnahen Angaben zurück', () => {
  pg.sql(`insert into public.sensitive_consents (user_id, version, withdrawn_at) values ('${A}', '1', now());`)
  const session = { id: 's1', type: 'run', durationMin: 30, rpe: 5, note: '', giScore: 2, energyFeel: 4 }
  const row = lies(pg.sql(alsNutzer(altSchreibt('w1', tag('w1', { weightKg: 70, sleepHours: 7, stress: 3, sessions: [session] }), 'alt') + zeig('w1'))))
  const text = JSON.stringify(row.payload)
  expect(row.payload).toMatchObject({ weightKg: 70, sleepHours: null, stress: null })
  expect(text).not.toContain('giScore')
  expect(text).not.toContain('energyFeel')
  expect(Object.keys(row.payload[LISTS] as DayLists).sort()).toEqual(['s:s1', 'weightKg'])
  pg.sql(`delete from public.sensitive_consents;`)
})

/** Fund TR1 der Fremdprüfung: Der Auslöser setzte beim Räumen wieder ein, was die App eben entfernt hatte. */
const widerruft = (sql: string) => { pg.sql(`insert into public.sensitive_consents (user_id, version, withdrawn_at) values ('${A}', '1', now());`); try { return lies(pg.sql(sql)) } finally { pg.sql('delete from public.sensitive_consents;') } }
const einheit = { id: 's1', type: 'run', durationMin: 30, rpe: 5, note: '' }

test('widerrufen: die App ohne Listen räumt eine gefüllte Zeile, im Klartext und in den Listen', () => {
  pg.sql(alsNutzer(altSchreibt('w2', tag('w2', { weightKg: 70, sleepHours: 7.25, stress: 4, sessions: [{ ...einheit, giScore: 2, energyFeel: 4 }] }), 'alt')))
  const row = widerruft(alsNutzer(neuSchreibt('w2', tag('w2', { weightKg: 70, sessions: [{ ...einheit, giScore: null, energyFeel: null }] }, 2), 'alt') + '\n' + zeig('w2')))
  expect(row.payload).toMatchObject({ weightKg: 70, sleepHours: null, stress: null })
  expect(Object.keys(row.payload[LISTS] as DayLists).sort()).toEqual(['s:s1', 'weightKg'])
  expect(JSON.stringify(row.payload)).not.toMatch(/7\.25|giScore|energyFeel/)
})

test('widerrufen: auch ein Tag, den eine andere App-Fassung mit Listen schrieb, wird geräumt', () => {
  const l = enter(enter({}, 'weightKg', 71, [], 'e1'), 'sleepHours', 6.75, [], 'e2')
  pg.sql(alsNutzer(neuSchreibt('w3', rowPayload(l, tag('w3', { weightKg: 71, sleepHours: 6.75 })), 'b')))
  const row = widerruft(alsNutzer(neuSchreibt('w3', tag('w3', { weightKg: 71 }, 2), 'alt') + '\n' + zeig('w3')))
  expect(JSON.stringify(row.payload)).not.toContain('6.75')
  expect(lebt(row, 'weightKg')).toContain(71)
})

test('widerrufen und schon geräumt: was jemand mit Einwilligung eintrug, geht unverändert mit zurück und bleibt', () => {
  pg.sql(alsNutzer(altSchreibt('w4', tag('w4', { weightKg: 70, sleepHours: 8 }), 'trainer')))
  const row = widerruft(alsNutzer(neuSchreibt('w4', tag('w4', { weightKg: 72, sleepHours: 8 }, 2), 'alt') + '\n' + zeig('w4')))
  expect(row.payload).toMatchObject({ weightKg: 72, sleepHours: 8 })
  expect(lebt(row, 'sleepHours')).toEqual([8])
})

test('als geräumt vermerkt: auch, was nur noch in den Listen steht, ist weg', () => {
  const l = enter({}, 'sleepHours', 6.75, [], 'e1')
  pg.sql(alsNutzer(neuSchreibt('w5', rowPayload(l, tag('w5', { sleepHours: 6.75 })), 'b')))
  // Eine App ohne Listen leert den Schlaf: Im Klartext steht nichts mehr, in den Listen noch beide Aussagen.
  const vorher = lies(pg.sql(alsNutzer(neuSchreibt('w5', tag('w5', { weightKg: 70 }, 2), 'alt') + '\n' + zeig('w5'))))
  expect(vorher.payload.sleepHours).toBeNull()
  expect(lebt(vorher, 'sleepHours')).toEqual([6.75, null])
  pg.sql(alsNutzer(altSchreibt('w6', tag('w6', { sleepHours: 8 }), 'trainer')))
  const w = "'2026-12-20T10:00:00Z'"
  pg.sql(`insert into public.sensitive_consents (user_id, version, withdrawn_at) values ('${A}', '1', ${w});` + alsNutzer(`update public.sensitive_consents set cleared_withdrawal = ${w} where user_id = '${A}';`))
  const nachher = lies(pg.sql(alsNutzer(zeig('w5'))))
  expect(nachher.revision).toBeGreaterThan(vorher.revision)
  expect(Object.keys(nachher.payload[LISTS] as DayLists)).toEqual(['weightKg'])
  expect(lies(pg.sql(alsNutzer(zeig('w6')))).payload).toMatchObject({ sleepHours: 8 })
  pg.sql('delete from public.sensitive_consents;')
})

test('widerrufen im fremden Bestand: ein Trainer räumt nicht, was der Inhaber eingetragen hat', () => {
  pg.sql(alsNutzer(altSchreibt('t1', tag('t1', { weightKg: 70, sleepHours: 7.5 }), 'inhaber')))
  pg.sql(`create or replace function public.can_use_pool(p_owner uuid) returns boolean language sql stable as $$ select true $$;
    create policy pruef_team on public.athlete_series to authenticated using (true) with check (true);
    insert into public.sensitive_consents (user_id, version, withdrawn_at) values ('${B}', '1', now());`)
  const row = lies(pg.sql(alsNutzer(neuSchreibt('t1', tag('t1', { weightKg: 71, sleepHours: 9 }, 2), 'trainer') + '\n' + zeig('t1'), B)))
  expect(row.payload).toMatchObject({ weightKg: 71, sleepHours: 7.5 })
  expect(lebt(row, 'sleepHours')).toEqual([7.5])
  pg.sql(`create or replace function public.can_use_pool(p_owner uuid) returns boolean language sql stable as $$ select p_owner = auth.uid() $$; drop policy pruef_team on public.athlete_series; delete from public.sensitive_consents;`)
})

test('die Funktionen sind für niemanden aufrufbar, Fremdes bleibt gesperrt', () => {
  for (const f of ['public.diary_day_fields(jsonb)', 'public.series_day_lists()', 'public.series_clear_lists()']) for (const rolle of ['anon', 'authenticated']) expect(pg.sql(`select has_function_privilege('${rolle}', '${f}', 'execute');`).trim()).toBe('f')
  expect(() => pg.sql(alsNutzer(altSchreibt('fremd', tag('fremd', { weightKg: 70 }), 'alt'), B))).toThrow(/row-level security/)
})

test('gewürfelt: jede Zeile wie im Gegenstück', () => {
  test.setTimeout(240_000)
  const laeufe = Number(process.env.KYDON_ZUFALL ?? 1500)
  let x = 4711
  const zufall = (n: number) => {
    x = (x * 1103515245 + 12345) % 2147483648
    return Math.floor((x / 2147483648) * n)
  }
  const felder = (): Entry => {
    const out: Entry = {}
    if (zufall(3)) out.weightKg = zufall(2) ? 70 + zufall(4) : 70.5
    if (zufall(3) === 0) out.sleepHours = 6 + zufall(3)
    if (zufall(3) === 0) out.stress = 1 + zufall(5)
    if (zufall(3) === 0) out.note = ['', 'Müde', 'a "b" \\ \'c\''][zufall(3)]
    out.sessions = ['s1', 's2'].filter(() => zufall(2)).map((id) => ({ id, type: 'run', durationMin: 30 + zufall(2), rpe: null, note: '', ...(zufall(2) ? { giScore: zufall(4) } : {}), ...(zufall(3) ? {} : { energyFeel: null }) }))
    return out
  }
  type Schritt = { id: string; art: 'alt' | 'alt geprüft' | 'löscht' | 'neu' | 'neu löscht'; geraet: string; payload: Entry; widerrufen: boolean }
  const schritte: Schritt[] = []
  const teile: string[] = []
  let widerrufen = false
  for (let lauf = 0; lauf < laeufe; lauf++) {
    const id = `r${lauf}`
    let l: DayLists = {}
    let zuletzt: Entry = {}
    for (let n = 0; n < 5; n++) {
      if (zufall(8) === 0) {
        widerrufen = !widerrufen
        teile.push(widerrufen ? `insert into public.sensitive_consents (user_id, version, withdrawn_at) values ('${A}', '1', now()) on conflict (user_id) do update set withdrawn_at = now();` : `update public.sensitive_consents set withdrawn_at = null;`)
      }
      const art = (['alt', 'alt', 'alt geprüft', 'alt geprüft', 'löscht', 'neu', 'neu', 'neu löscht'] as const)[zufall(8)]
      const geraet = ['x', 'y'][zufall(2)]
      let payload = tag(id, felder(), n + 1)
      if (art === 'neu') {
        for (const [key, v] of dayFields(payload)) l = enter(l, key, v, (l[key]?.live ?? []).filter(() => zufall(2)).map((e) => e.id), `e${n}`)
        payload = rowPayload(l, payload)
      }
      // Wie eine App nach dem Räumen: was dort gesundheitsnah steht, geht manchmal unverändert mit zurück.
      if (art.startsWith('alt') && zufall(2)) for (const key of ['sleepHours', 'stress']) payload = { ...payload, [key]: zuletzt[key] ?? null }
      if (art !== 'neu löscht' && art !== 'löscht') zuletzt = payload
      schritte.push({ id, art, geraet, payload, widerrufen })
      teile.push(alsNutzer((art === 'alt' ? altSchreibt(id, payload, geraet) : art === 'löscht' ? altLoescht(id, geraet) : neuSchreibt(id, art === 'neu löscht' ? null : payload, geraet)) + '\n' + zeig(id)).replace(/$/, '\n\\echo ---'))
    }
  }
  const antworten = pg.sql(teile.join('\n')).split('---\n').slice(0, schritte.length)
  const zeilen = new Map<string, SeriesVersion>()
  let verglichen = 0
  schritte.forEach((s, i) => {
    const text = antworten[i].trim()
    const alt = zeilen.get(s.id) ?? null
    if (!text) return expect(alt, `Schritt ${i}: keine Zeile`).toBeNull()
    const ist = JSON.parse(text) as SeriesVersion
    // `push_series` schreibt Gleiches kein zweites Mal, und zweimal löschen ist einmal.
    if (ist.revision === alt?.revision) return
    const next = { payload: s.art === 'löscht' ? alt!.payload : s.art === 'neu löscht' ? {} : s.payload, deleted: s.art.endsWith('löscht'), device: s.geraet, revision: ist.revision }
    const soll = dayTrigger(alt, next, A, s.widerrufen, { upsert: s.art === 'alt' })
    expect(ist.deleted, `Schritt ${i}`).toBe(soll.deleted)
    // Die Listen ohne Reihenfolge; alles andere wörtlich, wie `jsonb` es ablegt.
    const ordne = (p: Entry) => canonicalJson({ ...p, [LISTS]: p[LISTS] && Object.fromEntries(Object.entries(p[LISTS] as DayLists).map(([key, f]) => [key, { live: [...f.live].sort((a, b) => (a.id < b.id ? -1 : 1)), over: [...f.over].sort() }])) })
    expect(ordne(ist.payload), `Schritt ${i} (${s.art})`).toBe(ordne(soll.payload))
    listsOfRow(ist.payload, A, ist.revision)
    zeilen.set(s.id, ist)
    verglichen++
  })
  console.log(`AUSLÖSER: ${verglichen} Schreibvorgänge verglichen`)
  expect(verglichen).toBeGreaterThan(laeufe * 2)
})
