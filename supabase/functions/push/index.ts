/**
 * Versand von Push-Benachrichtigungen (Web Push mit VAPID, Bibliothek
 * web-push).
 *
 * ACHT AKTIONEN
 *   due        — stündlich aus pg_cron, nur mit dem Cron-Geheimnis. Meldet
 *                allen, deren nächstes Fälligkeitsdatum erreicht ist.
 *   test       — eine Probenachricht an die eigenen Geräte.
 *   broadcast  — Nachricht an alle Abonnenten. Nur der Admin
 *                (is_analytics_admin in der Datenbank).
 *   coach      — Nachricht eines Trainers an aktiv verbundene Athleten.
 *   release    — Hinweis auf eine neue App-Fassung, jede Kennung genau einmal.
 *                Admin (Token) oder Cron-Geheimnis (Deploy-Aufruf).
 *   plan_offer — alle zehn Minuten aus pg_cron: meldet Athleten, dass ein Trainer
 *                ihnen einen Plan angeboten hat (ohne Namen und Inhalt).
 *   activity   — alle zehn Minuten aus pg_cron: meldet Trainern, dass
 *                verbundene Athleten etwas eingetragen haben (nur Anzahl).
 *   training   — alle zehn Minuten aus pg_cron: Erinnerung an eine Trainingseinheit
 *                zu den Zeitpunkten, die das Gerät gemeldet hat (push_training).
 *   (due meldet ausserdem Termine: Wettkampf am Vortag, Testtermin am Tag.)
 *
 * Jedes Gerät hat Themen (due, agenda, release, activity, weekly, plan); Meldungen gehen nur
 * an Geräte, die das Thema eingeschaltet haben.
 *
 * Wer anfragt, bestimmt ein geprüftes Token — nie ein Feld im Körper.
 * Abgelaufene Abonnements (404/410 vom Push-Dienst) werden gelöscht.
 */

// @ts-expect-error — Deno-Modulauflösung; diese Datei läuft nicht im Browser-Bau.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
// @ts-expect-error — Deno-Modulauflösung.
import webpush from 'npm:web-push@3.6.7'
import {
  LIMITS,
  activityPayload,
  agendaPayload,
  isReleaseId,
  releasePayload,
  wantsTopic,
  type PushTopic,
  MAX_BODY,
  MAX_COACH_BODY,
  MAX_TITLE,
  broadcastPayload,
  cleanText,
  coachPayload,
  duePayload,
  weeklyPayload,
  planOfferPayload,
  trainingPayload,
  dueTraining,
  weekStartUtc,
  testPayload,
  type PushKind,
  type PushPayload,
} from '../_shared/push.ts'
import { after, chunks, pages } from '../_shared/pages.ts'

// @ts-expect-error — Deno steht nur zur Laufzeit der Edge Function bereit.
const env = (key: string): string => Deno.env.get(key) ?? ''

const ALLOWED_ORIGINS = new Set(
  ['https://kydon.app', 'https://www.kydon.app', 'https://baseline-diagnostics.netlify.app', env('APP_ORIGIN')].filter(Boolean),
)

function corsFor(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? ''
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
  if (ALLOWED_ORIGINS.has(origin)) headers['Access-Control-Allow-Origin'] = origin
  return headers
}

const reply = (req: Request, status: number, body: unknown = { ok: status < 300 }) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsFor(req), 'Content-Type': 'application/json' } })

interface Subscription {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
  locale: string
  topics?: string[] | null
}

// deno-lint-ignore no-explicit-any
type Db = any

function forTopic(subs: Subscription[] | null, topic: PushTopic): Subscription[] {
  return (subs ?? []).filter((s) => wantsTopic(s.topics, topic))
}

/** So viele Sendungen zugleich: nacheinander reichte die Laufzeit der Function nur für einige hundert Geräte. */
const PARALLEL = 20
/** So viele Konten je Schritt. Nach jedem ist vermerkt, was gesendet ist: bricht ein Lauf ab, setzt der nächste dort an. */
const STEP = 100

async function sendAll(db: Db, subs: Subscription[], payloadFor: (s: Subscription) => PushPayload) {
  const result = { sent: 0, gone: 0, failed: 0 }
  const sendOne = async (sub: Subscription) => {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payloadFor(sub)),
        { TTL: 60 * 60 * 24, urgency: 'normal' },
      )
      result.sent++
      await db.from('push_subscriptions').update({ last_success_at: new Date().toISOString() }).eq('id', sub.id)
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) {
        result.gone++
        await db.from('push_subscriptions').delete().eq('id', sub.id)
      } else {
        result.failed++
      }
    }
  }
  for (const group of chunks(subs, PARALLEL)) await Promise.all(group.map(sendOne))
  return result
}

const add = (sum: Record<string, number>, more: Record<string, number>) => {
  for (const k of Object.keys(more)) sum[k] = (sum[k] ?? 0) + more[k]
}

/** Alle Geräte dieser Konten. */
async function devicesOf(db: Db, ids: string[]): Promise<Subscription[]> {
  const all: Subscription[] = []
  for await (const page of pages<Subscription>((last) => {
    const q = db.from('push_subscriptions').select('*').in('user_id', ids)
    return (last ? q.gt('id', last.id) : q).order('id').limit(1000)
  })) all.push(...page)
  return all
}

/**
 * Alle Geräte, in Seiten. Begonnen wird an zufälliger Stelle: reicht die Laufzeit einmal nicht für alle, trifft es
 * nicht jedes Mal dieselben.
 */
async function* allDevices(db: Db, topic?: PushTopic): AsyncGenerator<Subscription[]> {
  const from = crypto.randomUUID()
  for (const upper of [true, false]) {
    yield* pages<Subscription>((last) => {
      let q = db.from('push_subscriptions').select('*')
      if (topic === 'weekly') q = q.contains('topics', [topic])
      if (upper || last) q = q.gt('id', last?.id ?? from)
      if (!upper) q = q.lte('id', from)
      return q.order('id').limit(STEP)
    })
  }
}

interface DueRow { user_id: string; kind?: string; due_at: string; sent_for: string | null }

/**
 * Was fällig und noch nicht gemeldet ist, das Älteste zuerst. Gemeldete Zeilen bleiben stehen, bis das Gerät ein neues
 * Datum schickt; ob eine schon gemeldet ist, sagt erst der Vergleich zweier Spalten, und den kann die Anfrage nicht.
 */
async function* dueRows(db: Db, table: 'push_due' | 'push_agenda', now: string): AsyncGenerator<DueRow[]> {
  const order = table === 'push_due' ? ['due_at', 'user_id'] : ['due_at', 'user_id', 'kind']
  for await (const page of pages<DueRow>((last) => {
    let q = db.from(table).select([...order, 'sent_for'].join(', ')).lte('due_at', now)
    if (last) q = q.or(after(last, order))
    for (const c of order) q = q.order(c)
    return q.limit(1000)
  })) {
    yield* chunks(page.filter((d) => d.sent_for !== d.due_at), STEP)
  }
}

async function log(db: Db, kind: PushKind, sender: string | null, recipients: (string | null)[]) {
  if (recipients.length === 0) return
  await db.from('push_log').insert(recipients.map((recipient) => ({ kind, sender, recipient })))
}

async function countSince(db: Db, sender: string, kind: PushKind, hours: number, recipient?: string) {
  let q = db
    .from('push_log')
    .select('id', { count: 'exact', head: true })
    .eq('sender', sender)
    .eq('kind', kind)
    .gte('created_at', new Date(Date.now() - hours * 3600_000).toISOString())
  if (recipient) q = q.eq('recipient', recipient)
  const { count } = await q
  return count ?? 0
}

/**
 * Cron-Geheimnis prüfen, ohne früh abzubrechen (R11.10, S-08): `!==` endet beim ersten
 * abweichenden Zeichen, die Laufzeit verriete so Stück für Stück das Geheimnis. Ein leeres
 * oder fehlendes Geheimnis gilt nie als gleich.
 */
function sameSecret(given: string, expected: string | null | undefined): boolean {
  if (!expected || !given) return false
  const a = new TextEncoder().encode(given)
  const b = new TextEncoder().encode(expected)
  let diff = a.length ^ b.length
  for (let i = 0; i < b.length; i++) diff |= (a[i % (a.length || 1)] ?? 0) ^ b[i]
  return diff === 0
}

// @ts-expect-error — Deno-Laufzeit.
Deno.serve((req: Request) => handle(req).catch(() => reply(req, 500, { ok: false, reason: 'failed' })))

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsFor(req) })
  if (req.method !== 'POST') return reply(req, 405)
  const origin = req.headers.get('Origin')
  if (origin && !ALLOWED_ORIGINS.has(origin)) return reply(req, 403)

  const text = await req.text()
  if (text.length > 4096) return reply(req, 413)
  let body: Record<string, unknown>
  try {
    body = JSON.parse(text)
  } catch {
    return reply(req, 400, { ok: false, reason: 'json' })
  }

  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  })
  const { data: config, error: configError } = await db.rpc('push_config')
  if (configError || !config?.vapid_private) return reply(req, 503, { ok: false, reason: 'not_configured' })
  webpush.setVapidDetails('mailto:info@kydon.app', config.vapid_public, config.vapid_private)

  // --- Zeitgesteuert --------------------------------------------------------
  if (body.action === 'due') {
    const secret = req.headers.get('x-cron-secret') ?? ''
    if (!sameSecret(secret, config.cron_secret)) return reply(req, 401)
    const now = new Date().toISOString()
    let users = 0
    const result = { sent: 0, gone: 0, failed: 0 }
    for await (const pending of dueRows(db, 'push_due', now)) {
      const ids = pending.map((d) => d.user_id)
      add(result, await sendAll(db, forTopic(await devicesOf(db, ids), 'due'), (s) => duePayload(s.locale)))
      await Promise.all(pending.map((d) => db.from('push_due').update({ sent_for: d.due_at }).eq('user_id', d.user_id)))
      await log(db, 'due', null, ids)
      users += ids.length
    }
    // Termine: Wettkampf am Vortag, Testtermin am Tag. Ein Datum je Konto und Art.
    let agendaUsers = 0
    for await (const pending of dueRows(db, 'push_agenda', now)) {
      for (const kind of ['competition', 'assessment'] as const) {
        const rows = pending.filter((d) => d.kind === kind)
        if (rows.length === 0) continue
        const ids = rows.map((d) => d.user_id)
        await sendAll(db, forTopic(await devicesOf(db, ids), 'agenda'), (s) => agendaPayload(kind, s.locale))
        await Promise.all(rows.map((d) => db.from('push_agenda').update({ sent_for: d.due_at }).eq('user_id', d.user_id).eq('kind', kind)))
        await log(db, 'agenda', null, ids)
        agendaUsers += ids.length
      }
    }
    return reply(req, 200, { ok: true, users, agendaUsers, ...result })
  }

  // --- Trainingserinnerung: alle zehn Minuten, nur Zeitpunkte ------------------------
  // Fällig ist, was erreicht und höchstens zwei Stunden alt ist; Älteres verfällt ohne
  // Nachricht (eine Erinnerung nach dem Training hilft niemandem). Je Konto und Lauf
  // eine Nachricht; danach werden die erreichten Zeitpunkte dieses Kontos gelöscht. Was der Lauf
  // nicht mehr schafft, bleibt stehen und kommt zehn Minuten später.
  if (body.action === 'training') {
    const secret = req.headers.get('x-cron-secret') ?? ''
    if (!sameSecret(secret, config.cron_secret)) return reply(req, 401)
    const now = new Date()
    const reached = now.toISOString()
    const result = { sent: 0, gone: 0, failed: 0 }
    const done = new Set<string>()
    type Row = { user_id: string; due_at: string }
    const order = ['due_at', 'user_id']
    for await (const page of pages<Row>((last) => {
      let q = db.from('push_training').select('user_id, due_at').lte('due_at', reached)
      if (last) q = q.or(after(last, order))
      return q.order('due_at').order('user_id').limit(1000)
    })) {
      for (const ids of chunks(dueTraining(page, now).filter((id) => !done.has(id)), STEP)) {
        add(result, await sendAll(db, forTopic(await devicesOf(db, ids), 'agenda'), (s) => trainingPayload(s.locale)))
        await db.from('push_training').delete().in('user_id', ids).lte('due_at', reached)
        await log(db, 'agenda', null, ids)
        for (const id of ids) done.add(id)
      }
    }
    // Übrig ist nur Verfallenes.
    await db.from('push_training').delete().lte('due_at', reached)
    return reply(req, 200, { ok: true, users: done.size, ...result })
  }

  // --- Montagsbrief: zeitgesteuert, einmal je Woche und Konto -------------------------
  if (body.action === 'weekly') {
    const secret = req.headers.get('x-cron-secret') ?? ''
    if (!sameSecret(secret, config.cron_secret)) return reply(req, 401)
    const since = weekStartUtc(new Date()).toISOString()
    const began = new Date().toISOString()
    const users = new Set<string>()
    const result = { sent: 0, gone: 0, failed: 0 }
    for await (const page of allDevices(db, 'weekly')) {
      const wanted = forTopic(page, 'weekly')
      if (wanted.length === 0) continue
      // Nur frühere Läufe zählen: ein zweites Gerät desselben Kontos kommt vielleicht erst auf der nächsten Seite.
      const { data: already, error } = await db.from('push_log').select('recipient').eq('kind', 'weekly').gte('created_at', since).lt('created_at', began).in('recipient', [...new Set(wanted.map((s) => s.user_id))])
      if (error) throw new Error('read_failed')
      const done = new Set((already ?? []).map((r: { recipient: string }) => r.recipient))
      const fresh = wanted.filter((s) => !done.has(s.user_id))
      add(result, await sendAll(db, fresh, (s) => weeklyPayload(s.locale)))
      const news = [...new Set(fresh.map((s) => s.user_id))].filter((id) => !users.has(id))
      await log(db, 'weekly', null, news)
      for (const id of news) users.add(id)
    }
    return reply(req, 200, { ok: true, users: users.size, ...result })
  }

  // --- Neue App-Fassung ankündigen: Cron-Geheimnis (Deploy) oder Admin ----------------
  if (body.action === 'release') {
    if (!isReleaseId(body.releaseId)) return reply(req, 400, { ok: false, reason: 'release' })
    let sender: string | null = null
    const secret = req.headers.get('x-cron-secret') ?? ''
    if (!sameSecret(secret, config.cron_secret)) {
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
      if (!token) return reply(req, 401)
      const { data: auth } = await db.auth.getUser(token)
      if (!auth?.user) return reply(req, 401)
      const asUser = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
        auth: { persistSession: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      })
      const { data: isAdmin } = await asUser.rpc('is_analytics_admin')
      if (isAdmin !== true) return reply(req, 403)
      sender = auth.user.id
      if ((await countSince(db, sender, 'release', 24)) >= LIMITS.releasePerDay) return reply(req, 429)
    }
    // Jede Kennung genau einmal: der Primärschlüssel entscheidet, nicht eine Vorabfrage.
    const { error: dup } = await db.from('push_releases').insert({ release_id: body.releaseId, sender })
    if (dup) return reply(req, 200, { ok: true, skipped: 'already_sent' })
    const result = { sent: 0, gone: 0, failed: 0 }
    for await (const page of allDevices(db)) add(result, await sendAll(db, forTopic(page, 'release'), (s) => releasePayload(s.locale)))
    await log(db, 'release', sender, [null])
    return reply(req, 200, { ok: true, ...result })
  }

  // --- Aktivität: Trainer erfahren, dass Athleten etwas eingetragen haben ---------------
  if (body.action === 'activity') {
    const secret = req.headers.get('x-cron-secret') ?? ''
    if (!sameSecret(secret, config.cron_secret)) return reply(req, 401)
    const { data: events } = await db
      .from('push_events')
      .select('id, coach_id, athlete_user, created_at')
      .is('sent_at', null)
      .in('kind', ['result', 'entry'])
      .order('created_at', { ascending: true })
      .limit(2000)
    const list: { id: number; coach_id: string; athlete_user: string; created_at: string }[] = events ?? []
    if (list.length === 0) return reply(req, 200, { ok: true, coaches: 0 })
    const byCoach = new Map<string, typeof list>()
    for (const e of list) byCoach.set(e.coach_id, [...(byCoach.get(e.coach_id) ?? []), e])
    let coaches = 0
    const doneIds: number[] = []
    for (const [coachId, rows] of byCoach) {
      // Höchstens eine Meldung je Stunde; was dazwischen liegt, wandert in die nächste.
      const recent = await db
        .from('push_log')
        .select('id', { count: 'exact', head: true })
        .eq('kind', 'activity')
        .eq('recipient', coachId)
        .gte('created_at', new Date(Date.now() - 3600_000).toISOString())
      if ((recent.count ?? 0) >= LIMITS.activityPerCoachPerHour) continue
      const athletes = new Set(rows.map((r) => r.athlete_user)).size
      const { data: subs } = await db.from('push_subscriptions').select('*').eq('user_id', coachId)
      await sendAll(db, forTopic(subs, 'activity'), (s) => activityPayload(s.locale, athletes))
      await log(db, 'activity', null, [coachId])
      doneIds.push(...rows.map((r) => r.id))
      coaches++
    }
    if (doneIds.length > 0) await db.from('push_events').update({ sent_at: new Date().toISOString() }).in('id', doneIds)
    return reply(req, 200, { ok: true, coaches })
  }

  // --- Angebot vom Trainer: der Athlet erfährt, dass ein Plan wartet ---------------------
  if (body.action === 'plan_offer') {
    const secret = req.headers.get('x-cron-secret') ?? ''
    if (!sameSecret(secret, config.cron_secret)) return reply(req, 401)
    const { data: events } = await db.from('push_events').select('id, athlete_user').is('sent_at', null).eq('kind', 'plan_offer').order('created_at', { ascending: true }).limit(2000)
    const list: { id: number; athlete_user: string }[] = events ?? []
    if (list.length === 0) return reply(req, 200, { ok: true, athletes: 0 })
    const byAthlete = new Map<string, number[]>()
    for (const e of list) byAthlete.set(e.athlete_user, [...(byAthlete.get(e.athlete_user) ?? []), e.id])
    let athletes = 0
    const doneIds: number[] = []
    for (const [userId, ids] of byAthlete) {
      // Höchstens eine Meldung je Stunde; was dazwischen liegt, wandert in die nächste.
      const recent = await db
        .from('push_log')
        .select('id', { count: 'exact', head: true })
        .eq('kind', 'plan')
        .eq('recipient', userId)
        .gte('created_at', new Date(Date.now() - 3600_000).toISOString())
      if ((recent.count ?? 0) >= LIMITS.planPerAthletePerHour) continue
      const { data: subs } = await db.from('push_subscriptions').select('*').eq('user_id', userId)
      await sendAll(db, forTopic(subs, 'plan'), (s) => planOfferPayload(s.locale))
      await log(db, 'plan', null, [userId])
      doneIds.push(...ids)
      athletes++
    }
    if (doneIds.length > 0) await db.from('push_events').update({ sent_at: new Date().toISOString() }).in('id', doneIds)
    return reply(req, 200, { ok: true, athletes })
  }

  // --- Alles Übrige braucht eine Anmeldung ----------------------------------
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return reply(req, 401)
  const { data: auth } = await db.auth.getUser(token)
  const user = auth?.user
  if (!user) return reply(req, 401)

  if (body.action === 'test') {
    if ((await countSince(db, user.id, 'test', 1)) >= LIMITS.testPerHour) return reply(req, 429)
    const { data: subs } = await db.from('push_subscriptions').select('*').eq('user_id', user.id)
    const result = await sendAll(db, subs ?? [], (s) => testPayload(s.locale))
    await log(db, 'test', user.id, [user.id])
    return reply(req, 200, { ok: true, ...result })
  }

  if (body.action === 'broadcast') {
    // Die Frage stellt die Datenbank, mit dem Token der anfragenden Person.
    const asUser = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    })
    const { data: isAdmin } = await asUser.rpc('is_analytics_admin')
    if (isAdmin !== true) return reply(req, 403)
    const title = cleanText(body.title, MAX_TITLE)
    const message = cleanText(body.body, MAX_BODY)
    if (!title || !message) return reply(req, 400, { ok: false, reason: 'text' })
    if ((await countSince(db, user.id, 'broadcast', 24)) >= LIMITS.broadcastPerDay) return reply(req, 429)
    // Vor dem Senden vermerkt: bricht es unterwegs ab, zählt es trotzdem für die Tagesgrenze.
    await log(db, 'broadcast', user.id, [null])
    const result = { sent: 0, gone: 0, failed: 0 }
    for await (const page of allDevices(db)) add(result, await sendAll(db, page, () => broadcastPayload(title, message)))
    return reply(req, 200, { ok: true, ...result })
  }

  if (body.action === 'coach') {
    const message = cleanText(body.body, MAX_COACH_BODY)
    const athleteIds = Array.isArray(body.athleteIds)
      ? body.athleteIds.filter((id): id is string => typeof id === 'string').slice(0, 100)
      : []
    if (!message || athleteIds.length === 0) return reply(req, 400, { ok: false, reason: 'input' })

    // Nur aktiv verbundene Athleten mit eigenem Konto.
    const { data: links } = await db
      .from('coach_athlete_links')
      .select('athlete_id, athletes!inner(user_id)')
      .eq('coach_id', user.id)
      .eq('status', 'active')
      .in('athlete_id', athleteIds)
    const recipients: string[] = [
      ...new Set<string>(
        (links ?? [])
          .map((l: { athletes: { user_id: string | null } }) => l.athletes?.user_id)
          .filter((id: string | null): id is string => !!id),
      ),
    ]
    const allowed: string[] = []
    for (const r of recipients) {
      if ((await countSince(db, user.id, 'coach', 24, r)) < LIMITS.coachPerRecipientPerDay) allowed.push(r)
    }
    if (allowed.length === 0) return reply(req, recipients.length ? 429 : 403)
    const { data: subs } = await db.from('push_subscriptions').select('*').in('user_id', allowed)
    const result = await sendAll(db, subs ?? [], (s) => coachPayload(s.locale, message))
    await log(db, 'coach', user.id, allowed)
    return reply(req, 200, { ok: true, recipients: allowed.length, ...result })
  }

  return reply(req, 400, { ok: false, reason: 'action' })
}
