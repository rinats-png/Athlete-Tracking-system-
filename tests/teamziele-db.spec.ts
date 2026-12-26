import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { hatPostgres, startePostgres, type Postgres } from './lokalesPostgres'

/**
 * Teamziele (K13): die Zugriffsregeln der Migration gegen ein eigenes, leeres
 * Postgres auf diesem Rechner. Erfundene Konten; nichts davon ist produktiv.
 */
const COACH = '00000000-0000-4000-8000-00000000000c'
const ANNA = '00000000-0000-4000-8000-00000000000a'
const BEN = '00000000-0000-4000-8000-00000000000b'
const FREMD = '00000000-0000-4000-8000-00000000000f'
const ZIEL = '10000000-0000-4000-8000-000000000001'
/** Montag der laufenden Woche (UTC): gemeldet und gezeigt wird nur sie. */
const montag = (zurueck = 0) => {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) - 7 * zurueck)
  return d.toISOString().slice(0, 10)
}
const WOCHE = montag()

test.describe('K13: Datenbank', () => {
  test.skip(!hatPostgres, 'kein Postgres auf diesem Rechner')
  test.describe.configure({ mode: 'serial' })
  let db: Postgres
  /** Als angemeldete Person, mit Zeilenschutz. */
  const als = (uid: string, sql: string) => db.sql(`set request.jwt.claim.sub = '${uid}'; set role authenticated; ${sql}`).trim()
  const board = (uid: string) => als(uid, `select display_name || ':' || coalesce(units::text, '-') from public.team_goal_board('${ZIEL}', '${WOCHE}');`).split('\n').filter(Boolean)
  const zeilen = () => db.sql('select count(*) from public.team_goal_weeks;').trim()

  test.beforeAll(() => {
    db = startePostgres([])
    db.sql(`
      create table public.athletes (id uuid primary key, user_id uuid);
      create table public.coach_athlete_links (coach_id uuid, athlete_id uuid, status text);
      create table public.account_deletions (user_id uuid primary key, resumed_at timestamptz);
      create function public.lock_my_account() returns trigger language plpgsql as $$ begin return null; end $$;
      create function public.refuse_deleted_account() returns trigger language plpgsql as $$ begin return new; end $$;
      insert into auth.users values ('${COACH}'), ('${ANNA}'), ('${BEN}'), ('${FREMD}');
      insert into public.athletes values ('${ANNA}', '${ANNA}'), ('${BEN}', '${BEN}');
      insert into public.coach_athlete_links values ('${COACH}', '${ANNA}', 'active'), ('${COACH}', '${BEN}', 'active');
    `)
    db.sql(readFileSync('supabase/migrations/20261226100000_team_goals.sql', 'utf8'))
    als(COACH, `insert into public.team_goals (id, coach_id, name, target_units) values ('${ZIEL}', '${COACH}', 'Wochenziel', 3);`)
    als(ANNA, `insert into public.team_goal_members (goal_id, user_id, display_name) values ('${ZIEL}', '${ANNA}', 'Anna');`)
    als(BEN, `insert into public.team_goal_members (goal_id, user_id, display_name) values ('${ZIEL}', '${BEN}', 'Ben');`)
  })
  test.afterAll(() => db?.ende())

  test('K13.1: beigetreten ist privat: keine Beiträge möglich, niemand steht in der Gruppe', () => {
    expect(db.sql('select count(*) from public.team_goal_members where visible;').trim()).toBe('0')
    expect(() => als(ANNA, `insert into public.team_goal_weeks values ('${ZIEL}', '${ANNA}', '${WOCHE}', 2);`)).toThrow(/row-level security/)
    expect(board(COACH)).toEqual([])
    // Der Trainer sieht auch die Teilnahme selbst nicht.
    expect(als(COACH, 'select count(*) from public.team_goal_members;')).toBe('0')
  })

  test('nur eigene Zeilen, nur mit Verbindung; Fremde sehen und schreiben nichts', () => {
    expect(als(FREMD, 'select count(*) from public.team_goals;')).toBe('0')
    expect(() => als(FREMD, `insert into public.team_goal_members (goal_id, user_id) values ('${ZIEL}', '${FREMD}');`)).toThrow(/row-level security/)
    expect(() => als(BEN, `insert into public.team_goals (coach_id, name, target_units) values ('${COACH}', 'x', 1);`)).toThrow(/row-level security/)
    als(BEN, `update public.team_goal_members set visible = true where user_id = '${ANNA}';`)
    expect(db.sql(`select visible from public.team_goal_members where user_id = '${ANNA}';`).trim()).toBe('f')
    expect(() => als(BEN, `update public.team_goal_members set user_id = '${ANNA}';`)).toThrow(/permission denied/)
    expect(() => als(ANNA, 'set role anon; select * from public.team_goals;')).toThrow(/permission denied/)
  })

  test('sichtbar: nur die Sichtbaren, nach Namen, nicht nach Anzahl', () => {
    for (const [uid, n] of [[BEN, 3], [ANNA, 1]] as const) {
      als(uid, `update public.team_goal_members set visible = true where user_id = '${uid}'; insert into public.team_goal_weeks values ('${ZIEL}', '${uid}', '${WOCHE}', ${n});`)
    }
    expect(board(COACH)).toEqual(['Anna:1', 'Ben:3'])
    expect(board(ANNA)).toEqual(['Anna:1', 'Ben:3'])
    expect(board(FREMD)).toEqual([])
  })

  test('Sichtbarkeit aus löscht die Beiträge; K13.2: Austritt entfernt alles; Trennung vom Trainer blendet aus', () => {
    als(ANNA, `update public.team_goal_members set visible = false where user_id = '${ANNA}';`)
    expect(zeilen()).toBe('1')
    expect(board(COACH)).toEqual(['Ben:3'])
    als(BEN, `delete from public.team_goal_members where user_id = '${BEN}';`)
    expect(zeilen()).toBe('0')
    expect(board(COACH)).toEqual([])
    als(ANNA, `update public.team_goal_members set visible = true where user_id = '${ANNA}';`)
    expect(board(COACH)).toEqual(['Anna:-'])
    db.sql(`update public.coach_athlete_links set status = 'ended' where athlete_id = '${ANNA}';`)
    expect(board(COACH)).toEqual([])
    // M1: Das Ziel bleibt für das Mitglied sichtbar, sonst gäbe es kein «Austreten».
    expect(als(ANNA, 'select count(*) from public.team_goals;')).toBe('1')
    expect(() => als(ANNA, `update public.team_goal_members set visible = true where user_id = '${ANNA}';`)).toThrow(/row-level security/)
    // Erneut verbunden: ohne neue Zustimmung nichts sichtbar.
    db.sql(`update public.coach_athlete_links set status = 'active' where athlete_id = '${ANNA}';`)
    expect(db.sql(`select visible from public.team_goal_members where user_id = '${ANNA}';`).trim()).toBe('f')
    expect(board(COACH)).toEqual([])
    db.sql(`delete from public.coach_athlete_links where athlete_id = '${ANNA}';`)
    // Austreten geht auch ohne Verbindung.
    als(ANNA, `delete from public.team_goal_members where user_id = '${ANNA}';`)
    expect(db.sql('select count(*) from public.team_goal_members;').trim()).toBe('0')
  })

  test('M2: nur die laufende Woche, alte Wochenwerte werden gelöscht', () => {
    als(BEN, `insert into public.team_goal_members (goal_id, user_id, display_name) values ('${ZIEL}', '${BEN}', 'Ben'); update public.team_goal_members set visible = true where user_id = '${BEN}';`)
    expect(() => als(BEN, `insert into public.team_goal_weeks values ('${ZIEL}', '${BEN}', '${montag(3)}', 2);`)).toThrow(/row-level security/)
    db.sql(`insert into public.team_goal_weeks values ('${ZIEL}', '${BEN}', '${montag(3)}', 2), ('${ZIEL}', '${BEN}', '${WOCHE}', 1);`)
    expect(als(COACH, `select coalesce(units::text, '-') from public.team_goal_board('${ZIEL}', '${montag(3)}');`)).toBe('')
    db.sql('select public.purge_team_goal_weeks();')
    expect(db.sql('select week_start from public.team_goal_weeks;').trim()).toBe(WOCHE)
  })

  test('Kontolöschung räumt Ziele ab', () => {
    db.sql(`insert into public.account_deletions (user_id) values ('${COACH}');`)
    expect(db.sql('select count(*) from public.team_goals;').trim()).toBe('0')
  })
})
