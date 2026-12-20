import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import {
  DEFAULT_TOPICS,
  PUSH_TOPICS,
  activityPayload,
  weeklyPayload,
  planOfferPayload,
  weekStartUtc,
  agendaPayload,
  isReleaseId,
  releasePayload,
  wantsTopic,
} from '../supabase/functions/_shared/push'
import { agendaDates } from '../src/domain/pushAgenda'

/**
 * Push, zweite Stufe: Themen, Termine, neue App-Fassung, Aktivität an Trainer.
 * Was auf dem Sperrbildschirm steht, bleibt arm: keine Namen, keine Werte.
 */

const LOCALES = ['de', 'en', 'fr', 'es', 'nl', 'sv', 'da', 'nb', 'xx']

test.describe('Inhalt', () => {
  test('Terminmeldungen nennen weder Namen noch Zahlen, in jeder Sprache', () => {
    for (const l of LOCALES) {
      for (const k of ['competition', 'assessment'] as const) {
        const p = agendaPayload(k, l)
        expect(p.title.length, `${l} ${k}`).toBeGreaterThan(3)
        expect(p.body, `${l} ${k}`).not.toMatch(/\d/)
      }
      expect(agendaPayload('competition', l).tag).toBe('kydon-agenda-competition')
    }
    expect(agendaPayload('assessment', 'de').url).toBe('/diagnostik/termine')
  })

  test('die App-Aktualisierung sagt nur «neu», nichts Genaues', () => {
    for (const l of LOCALES) {
      const p = releasePayload(l)
      expect(p.body, l).not.toMatch(/\d/)
      expect(p.tag).toBe('kydon-release')
    }
  })

  test('Aktivität an Trainer: nur die Anzahl, kein Name, kein Test, kein Wert', () => {
    for (const l of LOCALES) {
      const one = activityPayload(l, 1)
      const many = activityPayload(l, 5)
      expect(one.body, l).not.toMatch(/\d/)
      expect(many.body, l).toContain('5')
      for (const p of [one, many]) expect(p.body, l).not.toMatch(/Cooper|Squat|kg|VO2|Sprung|Alex/i)
      expect(one.url).toBe('/trainer')
    }
    expect(activityPayload('de', 3).body).toBe('3 Athleten haben etwas eingetragen.')
  })
})

test.describe('Themen und Kennungen', () => {
  test('ohne Angabe gelten die Vorgabethemen (der Montagsbrief nicht); ein abgeschaltetes Thema bekommt nichts', () => {
    expect([...DEFAULT_TOPICS]).toEqual(PUSH_TOPICS.filter((t) => t !== 'weekly' && t !== 'plan'))
    expect(wantsTopic(null, 'plan')).toBe(false)
    expect(wantsTopic(null, 'weekly')).toBe(false)
    expect(wantsTopic(['weekly'], 'weekly')).toBe(true)
    expect(wantsTopic(null, 'release')).toBe(true)
    expect(wantsTopic(['due'], 'release')).toBe(false)
    expect(wantsTopic([], 'due')).toBe(false)
  })

  test('Kennungen einer Fassung: Datum, optional mit Zähler', () => {
    for (const ok of ['2026-09-30', '2026-09-30.2', '2026-12-01.12']) expect(isReleaseId(ok), ok).toBe(true)
    for (const bad of ['', '2026-9-30', 'latest', '2026-09-30.', '2026-09-30.1234', '2026-09-30; drop', 42, null]) expect(isReleaseId(bad), String(bad)).toBe(false)
  })
})

test.describe('Was ansteht', () => {
  const athlete = (competitionOn: string | null, planned: string[] = []) =>
    ({
      profile: { competition: competitionOn ? { name: 'x', on: competitionOn } : null },
      assessments: planned.map((d, i) => ({ id: String(i), performedOn: d, status: 'planned' })),
    }) as never

  test('Wettkampf: der Vortag; heute oder früher: nichts; morgen: heute', () => {
    expect(agendaDates(athlete('2026-10-10'), '2026-10-01').competition).toBe('2026-10-09')
    expect(agendaDates(athlete('2026-10-02'), '2026-10-01').competition).toBe('2026-10-01')
    expect(agendaDates(athlete('2026-10-01'), '2026-10-01').competition).toBeNull()
    expect(agendaDates(athlete('2026-09-01'), '2026-10-01').competition).toBeNull()
    expect(agendaDates(athlete(null), '2026-10-01').competition).toBeNull()
  })

  test('Testtermin: der nächste geplante, nie ein vergangener oder abgeschlossener', () => {
    expect(agendaDates(athlete(null, ['2026-10-20', '2026-10-05', '2026-09-01']), '2026-10-01').assessment).toBe('2026-10-05')
    expect(agendaDates(athlete(null, []), '2026-10-01').assessment).toBeNull()
    const done = { profile: { competition: null }, assessments: [{ id: 'a', performedOn: '2026-10-05', status: 'completed' }] } as never
    expect(agendaDates(done, '2026-10-01').assessment).toBeNull()
  })
})

test.describe('Datenbank (statische Prüfung der Migration)', () => {
  const sql = readFileSync('supabase/migrations/20260930100000_push_topics_activity.sql', 'utf-8')

  test('jede neue Tabelle hat RLS in derselben Migration', () => {
    for (const t of ['push_agenda', 'push_releases', 'push_events', 'push_prefs']) {
      expect(sql, t).toMatch(new RegExp(`create table public\\.${t} `))
      expect(sql, t).toMatch(new RegExp(`alter table public\\.${t} enable row level security`))
    }
  })

  test('Server-Tabellen sind für den Browser gesperrt; eigene Zeilen nur über eigene Regel', () => {
    for (const t of ['push_releases', 'push_events']) expect(sql).toMatch(new RegExp(`revoke all on public\\.${t} from anon, authenticated`))
    for (const t of ['push_agenda', 'push_prefs']) expect(sql).toMatch(new RegExp(`create policy ${t}_own_all on public\\.${t}`))
  })

  test('Auslöser laufen als Definer mit festem search_path und sind nicht aufrufbar', () => {
    for (const fn of ['push_activity_document', 'push_activity_series']) {
      const body = sql.slice(sql.indexOf(`function public.${fn}`))
      expect(body.slice(0, 400), fn).toMatch(/security definer\s+set search_path = public, pg_temp/)
      expect(sql).toMatch(new RegExp(`revoke all on function public\\.${fn}\\(\\) from public, anon, authenticated`))
    }
  })

  test('Aktivität geht nur an aktive Verbindungen und respektiert die Einstellung des Athleten', () => {
    expect(sql.match(/l\.status = 'active'/g)?.length).toBe(2)
    expect(sql.match(/push_prefs p where p\.user_id = new\.owner_id/g)?.length).toBe(2)
    expect(sql).toMatch(/n_new - n_old <= 20/)
  })

  test('das Cron-Geheimnis steht nicht in der Datei, nur der Vault-Zugriff', () => {
    expect(sql).toMatch(/decrypted_secret from vault\.decrypted_secrets where name='push_cron_secret'/)
    expect(sql).not.toMatch(/x-cron-secret['"]\s*,\s*'[A-Za-z0-9]{16,}'/)
  })
})

test.describe('Montagsbrief per Push (Etappe 8d)', () => {
  test('arm in jeder Sprache: kein Name, keine Zahl, Ziel ist der Brief', () => {
    for (const l of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']) {
      const p = weeklyPayload(l)
      expect(p.url).toBe('/brief')
      expect(p.title.length).toBeLessThanOrEqual(60)
      expect(p.body.length).toBeLessThanOrEqual(200)
      expect(`${p.title} ${p.body}`).not.toMatch(/\d/)
    }
    expect(weeklyPayload('xx').title).toBe('Your Monday brief')
  })
  test('die Woche beginnt am Montag 00:00 UTC', () => {
    expect(weekStartUtc(new Date('2026-10-04T12:00:00Z')).toISOString()).toBe('2026-09-28T00:00:00.000Z') // Sonntag
    expect(weekStartUtc(new Date('2026-10-05T07:00:00Z')).toISOString()).toBe('2026-10-05T00:00:00.000Z') // Montag
    expect(weekStartUtc(new Date('2026-10-07T23:59:00Z')).toISOString()).toBe('2026-10-05T00:00:00.000Z')
  })
  test('Migration: Constraints, Zeitplan montags, kein Geheimnis im Text', () => {
    const sql = readFileSync('supabase/migrations/20261004120000_push_weekly.sql', 'utf-8')
    expect(sql).toMatch(/'weekly'\]::text\[\]/)
    expect(sql).toMatch(/cron\.schedule\('push-weekly', '0 7 \* \* 1'/)
    expect(sql).toMatch(/vault\.decrypted_secrets/)
    expect(sql).not.toMatch(/x-cron-secret['"]\s*,\s*'[A-Za-z0-9]{16,}/)
  })
})

test.describe('Hinweis auf ein Angebot vom Trainer (Thema plan)', () => {
  test('arm in jeder Sprache: kein Name, keine Zahl, Ziel ist der Plan', () => {
    for (const l of ['de', 'en', 'fr', 'es', 'nl', 'sv', 'nb', 'da']) {
      const p = planOfferPayload(l)
      expect(p.url).toBe('/plan')
      expect(p.title.length).toBeLessThanOrEqual(60)
      expect(p.body.length).toBeLessThanOrEqual(200)
      expect(`${p.title} ${p.body}`).not.toMatch(/\d|Trainer [A-Z]/)
    }
    expect(planOfferPayload('xx').title).toBe('A new plan is waiting')
  })
  test('Migration: Thema nur als Angebot, Auslöser nach dem Anlegen, Empfänger ist der Athlet, kein Geheimnis im Text', () => {
    const sql = readFileSync('supabase/migrations/20261005110000_push_plan_offer.sql', 'utf-8')
    expect(sql).toMatch(/'weekly', 'plan'\]::text\[\]/)
    expect(sql).toMatch(/'plan_offer'/)
    expect(sql).toMatch(/after insert on public\.plan_assignments/)
    expect(sql).toMatch(/security definer/)
    expect(sql).toMatch(/revoke all on function public\.push_plan_offer\(\)/)
    expect(sql).toMatch(/cron\.schedule\('push-plan-offer'/)
    expect(sql).toMatch(/vault\.decrypted_secrets/)
    expect(sql).not.toMatch(/x-cron-secret['"]\s*,\s*'[A-Za-z0-9]{16,}/)
    // Der Auslöser meldet nur bei einem Angebot an einen Athleten mit Konto.
    expect(sql).toMatch(/new\.status = 'offered'/)
    expect(sql).toMatch(/a\.user_id is not null/)
  })
  test('die Funktion schickt nur mit Cron-Geheimnis, ohne Absender in der Nachricht, und die Aktivitätsmeldung ignoriert Plan-Ereignisse', () => {
    const code = readFileSync('supabase/functions/push/index.ts', 'utf-8')
    const block = code.slice(code.indexOf("body.action === 'plan_offer'"), code.indexOf('// --- Alles Übrige braucht eine Anmeldung'))
    // R11.10 S-08: Vergleich in konstanter Zeit, kein `!==` gegen das Geheimnis.
    expect(block).toMatch(/!sameSecret\(secret, config\.cron_secret\)/)
    expect(code).not.toMatch(/secret\s*[!=]==\s*config\.cron_secret/)
    expect(code).toMatch(/function sameSecret\(given: string, expected: string \| null \| undefined\): boolean \{\n\s+if \(!expected \|\| !given\) return false/)
    expect(block).toMatch(/planOfferPayload\(s\.locale\)/)
    expect(block).toMatch(/LIMITS\.planPerAthletePerHour/)
    expect(code).toMatch(/\.in\('kind', \['result', 'entry'\]\)/)
  })
})
