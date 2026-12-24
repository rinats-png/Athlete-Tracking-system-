/**
 * Kontolöschung — der einzige Ort im Projekt, an dem der Dienstschlüssel läuft.
 *
 * WARUM ES DAS ÜBERHAUPT BRAUCHT: Einen Auth-Eintrag zu löschen kann nur der
 * `service_role`-Schlüssel. Der darf nie ins Frontend (§41) — er geht an
 * sämtlichen Zugriffsregeln vorbei, und ein Angreifer mit diesem Schlüssel
 * hätte die ganze Datenbank. Also läuft der Vorgang hier, auf dem Server, und
 * der Browser bekommt nur das Ergebnis.
 *
 * DIE EINE REGEL, DIE DIESE FUNKTION SICHER MACHT: Die zu löschende Kennung
 * kommt AUSSCHLIESSLICH aus dem geprüften Token, nie aus dem Anfragekörper.
 * Ein `{ "user_id": "..." }` im Aufruf wird nicht gelesen — es gibt keinen
 * Codepfad dafür. Andernfalls wäre diese Funktion genau das Gegenteil ihres
 * Zwecks: ein Endpunkt, mit dem jeder Angemeldete jedes fremde Konto löscht.
 *
 * Der Ablauf ist bewusst mehrstufig und in dieser Reihenfolge:
 *   0. Prüfen, was die Löschung verhindert: Team mit Mitgliedern, Zahlungsanbieter nicht erreichbar. Bis hier ändert sich nichts.
 *   1. `delete_account_data()` räumt die Fachdaten in einer Transaktion. Scheitert das, läuft das Abo unverändert weiter.
 *   2. Danach enden offene Kassen und laufende Stripe-Abos (sonst buchte Stripe weiter ab).
 *   3. Erst wenn kein Abo mehr läuft, fällt der Auth-Eintrag, und mit ihm die Freischaltungszeile, die auf das Abo zeigt.
 * Jeder Abbruch dazwischen lässt sich wiederholen: Der Mensch kommt noch in sein Konto, und die Kennungen des Abos sind noch da.
 * Brach es nach dem Löschen der Daten ab, sagt die Antwort das (`auth_delete_failed`), auch wenn das Abo der Grund war
 * (`billing: 'cancel_failed'`): Auch Apps, die das Feld nicht kennen, sagen dann «Daten gelöscht, Konto besteht noch».
 */

// @ts-expect-error — Deno-Modulauflösung; diese Datei läuft nicht im Browser-Bau.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { accountMark, findCustomers, isEnded, isMissing, isOurs, listFor, sessionsOf, stripeDelete, stripeGet, stripePost, subscriptionsToCancel } from '../_shared/stripe.ts'

// @ts-expect-error — Deno steht nur zur Laufzeit der Edge Function bereit.
const env = (key: string): string => Deno.env.get(key) ?? ''

/**
 * Erlaubte Herkünfte. Eine Liste und keine Wildcard: Eine Wildcard stünde
 * hier billig da und würde jeder fremden Seite erlauben, den Aufruf im Namen
 * eines angemeldeten Nutzers zu versuchen.
 *
 * Drei Einträge, jeder mit Grund: die eigene Domain, ihre www-Form (falls
 * jemand sie so aufruft, bevor die Umleitung greift) und die Netlify-Adresse,
 * über die die App bis zur Umstellung des DNS erreichbar bleibt. `APP_ORIGIN`
 * ergänzt eine weitere — etwa eine Vorschau-Umgebung — ohne die Datei
 * anzufassen.
 */
const ALLOWED_ORIGINS = new Set(
  [
    'https://kydon.app',
    'https://www.kydon.app',
    'https://baseline-diagnostics.netlify.app',
    env('APP_ORIGIN'),
  ].filter(Boolean),
)

/**
 * Antwortkopf je Anfrage. Der Origin wird nur dann zurückgegeben, wenn er
 * auf der Liste steht — sonst bekommt der Browser keinen und verweigert die
 * Antwort seinerseits. `Vary: Origin` sagt jedem Zwischenspeicher, dass die
 * Antwort von der Herkunft abhängt.
 */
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

const json = (req: Request, body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsFor(req), 'Content-Type': 'application/json' },
  })

type Admin = ReturnType<typeof createClient>

/** Athleten, die mit diesem Konto gelöscht werden: eigene und betreute ohne Konto. */
async function athleteFolders(admin: Admin, userId: string): Promise<string[]> {
  const own = await admin.from('athletes').select('id').eq('user_id', userId)
  const links = await admin.from('coach_athlete_links').select('athlete_id').eq('coach_id', userId)
  const linked = ((links.data ?? []) as { athlete_id: string }[]).map((l) => l.athlete_id)
  const managed = linked.length ? await admin.from('athletes').select('id').is('user_id', null).in('id', linked) : null
  if (own.error || links.error || managed?.error) console.error('delete-account: Athletenordner unvollständig, Berichte von Hand prüfen', userId)
  return [...((own.data ?? []) as { id: string }[]), ...((managed?.data ?? []) as { id: string }[])].map((a) => a.id)
}

/**
 * Was sonst erst mit dem Anmeldekonto fiele, aber bis dahin WIRKT: das Kalender-Abo unter seiner geheimen Adresse,
 * geplante Mitteilungen, Verbindungen zu Gesundheitsanbietern. Bricht es beim Anmeldekonto ab, darf davon nichts
 * bleiben. Ein Fehler hält die Löschung nicht auf: ein zweiter Anlauf oder das Konto selbst nimmt die Zeilen mit.
 */
const STILL_ACTIVE = ['calendar_feeds', 'push_subscriptions', 'push_due', 'push_agenda', 'push_training', 'push_prefs', 'health_connections']

async function removeStillActive(admin: Admin, userId: string, teamId: string | undefined) {
  const gone = [...STILL_ACTIVE.map((table) => [table, 'user_id', userId]), ...(teamId ? [['teams', 'id', teamId]] : [])]
  for (const [table, column, value] of gone) {
    const { error } = await admin.from(table).delete().eq(column, value)
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') console.error('delete-account: Rest', table, error.message)
  }
}

/**
 * Berichte, Logo und Profilbild entfernen. Die Datenbank kennt sie nicht, ohne diesen Schritt blieben sie liegen.
 * Ein Fehler hält die Löschung nicht auf; er steht im Protokoll, mit dem Ordner, den der Betreiber leeren muss.
 */
async function removeFiles(admin: Admin, userId: string, athletes: string[]) {
  const folders: [string, string, string?][] = [['avatars', '', userId], ['branding', userId], ...athletes.map((id): [string, string] => ['reports', id])]
  for (const [bucket, folder, prefix] of folders) {
    try {
      const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 1000, ...(prefix ? { search: prefix } : {}) })
      if (error) throw new Error(error.message)
      const paths = ((data ?? []) as { name: string }[]).filter((f) => !prefix || f.name.startsWith(`${prefix}.`)).map((f) => (folder ? `${folder}/${f.name}` : f.name))
      if (paths.length === 0) continue
      const gone = await admin.storage.from(bucket).remove(paths)
      if (gone.error) throw new Error(gone.error.message)
    } catch (e) {
      console.error('delete-account: Dateien bitte von Hand entfernen', bucket, folder || userId, e instanceof Error ? e.message : '')
    }
  }
}

// @ts-expect-error — Deno-Laufzeit.
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsFor(req) })
  if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405)

  const auth = req.headers.get('Authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return json(req, { error: 'unauthorized' }, 401)

  const url = env('SUPABASE_URL')
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceKey) {
    // Nie sagen, WELCHE Einstellung fehlt: das ist eine Auskunft über den
    // Server an jemanden, der sie nicht braucht.
    console.error('delete-account: Umgebung unvollständig')
    return json(req, { error: 'server_misconfigured' }, 500)
  }

  // Zwei Clients mit klar getrennten Aufgaben. Der erste hat nur die Rechte
  // des Aufrufers und beantwortet genau eine Frage: wer bist du? Der zweite
  // handelt — mit einer Kennung, die der erste festgestellt hat.
  const asCaller = createClient(url, env('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  })
  const { data: userData, error: userError } = await asCaller.auth.getUser()
  const userId: string | undefined = userData?.user?.id
  if (userError || !userId) return json(req, { error: 'unauthorized' }, 401)

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

  // Ein Team mit weiteren Mitgliedern geht nicht nebenbei mit: sein Bestand
  // gehört dem Inhaber und wäre für alle weg. Erst auflösen oder leeren.
  // Vor allem anderen, auch vor den Abos: bei diesem Nein ändert sich nichts.
  // Ohne die Tabelle (42P01, PGRST205) gibt es keine Teams.
  const noTeams = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'
  const team = await admin.from('teams').select('id').eq('owner_id', userId).maybeSingle()
  const others = team.data ? await admin.from('team_members').select('user_id').eq('team_id', team.data.id).neq('user_id', userId) : null
  const teamError = team.error ?? others?.error
  if (teamError && !noTeams(teamError)) {
    console.error('delete-account: Team', teamError.message)
    return json(req, { error: 'delete_failed' }, 500)
  }
  if (others?.data?.length) return json(req, { error: 'team_has_members' }, 409)

  // Laufende Abos enden, BEVOR das Anmeldekonto fällt (R11.10). Die Freischaltungszeile fällt mit
  // dem Konto, das Abo bei Stripe nicht: es buchte weiter ab, ohne dass der
  // Mensch noch an das Kundenportal käme. Gelingt das Beenden nicht, bleibt
  // das Anmeldekonto — ein gelöschtes Konto mit laufender Abbuchung ist der
  // schlechteste Ausgang. Beendet wird sofort und ohne anteilige Erstattung
  // (Stripe-Vorgabe); ob anteilig erstattet wird, ist eine Entscheidung des
  // Betreibers (docs/r11/monetarisierung.md).
  const { data: entitlementRows, error: entitlementError } = await admin
    .from('entitlements')
    .select('status, stripe_subscription_id, stripe_customer_id')
    .eq('user_id', userId)
  if (entitlementError) {
    console.error('delete-account: Freischaltungen', entitlementError.message)
    return json(req, { error: 'delete_failed' }, 500)
  }
  const rows = entitlementRows ?? []
  const subscriptions = subscriptionsToCancel(rows)
  const stripeKey = env('STRIPE_SECRET_KEY')
  let dataDeleted = false
  let ended = 0
  // Ein dauerhaft falscher Schlüssel verhinderte sonst still jede Löschung (Art. 17 DSGVO): jeder Fall steht für
  // den Betreiber in `security_events`, nur mit dem Fingerabdruck des Kontos.
  const blocked = async (step: string, status: number, answer: number) => {
    console.error(`delete-account: ${step}`, status)
    const { error } = await admin.rpc('log_security_event', { p_event: 'account_deletion_blocked', p_detail: { account: await accountMark(userId), step, status } })
    if (error) console.error('delete-account: Vermerk', error.message)
    if (!dataDeleted) return json(req, { error: 'billing_cancel_failed' }, answer)
    return json(req, { error: 'auth_delete_failed', billing: 'cancel_failed', data_deleted: true, ...(ended ? { subscriptions_ended: true } : {}) }, answer)
  }
  if (subscriptions.length > 0 && !stripeKey) return blocked('kein Stripe-Schlüssel', 0, 500)
  // Antwortet der Zahlungsanbieter jetzt schon nicht, wird gar nicht erst gelöscht.
  if (stripeKey) {
    const found = await findCustomers(userId, stripeKey)
    if (typeof found === 'number') return blocked('Kunden suchen', found, 502)
  }

  // Das Team noch einmal, unmittelbar vor dem Löschen: zwischen der ersten Prüfung und hier liegen die Anfragen beim
  // Zahlungsanbieter. Erst die offenen Einladungen weg, damit niemand mehr dazukommt, dann zählen.
  const teamId = (team.data as { id?: string } | null)?.id
  if (teamId) {
    const invites = await admin.from('team_invites').delete().eq('team_id', teamId)
    const joined = await admin.from('team_members').select('user_id').eq('team_id', teamId).neq('user_id', userId)
    const failed = invites.error ?? joined.error
    if (failed && !noTeams(failed)) {
      console.error('delete-account: Team', failed.message)
      return json(req, { error: 'delete_failed' }, 500)
    }
    if (joined.data?.length) return json(req, { error: 'team_has_members' }, 409)
  }

  // Nachweis für den Webhook: nur was zu einem HIER gelöschten Konto gehört,
  // darf er später beenden. Er steht VOR dem Löschen: Ist bezahlen eingerichtet
  // und lässt er sich nicht schreiben, wird nichts gelöscht — sonst liefe eine
  // danach bezahlte Kasse weiter. Zurückgelesen, weil `log_security_event`
  // Fehler selbst verschluckt.
  const account = await accountMark(userId)
  const { error: markError } = await admin.rpc('log_security_event', { p_event: 'account_deleted', p_detail: { account } })
  if (stripeKey) {
    const { data: mark, error: readError } = await admin.from('security_events').select('id').eq('event', 'account_deleted').eq('detail->>account', account).limit(1)
    if (markError || readError || !mark?.length) {
      console.error('delete-account: Vermerk', markError?.message ?? readError?.message ?? 'fehlt')
      return json(req, { error: 'delete_failed' }, 500)
    }
  } else if (markError) console.error('delete-account: Vermerk', markError.message)

  // Dateien (ZK-3): welche Athleten mitgehen, weiss man nur VOR dem Löschen.
  const athletes = await athleteFolders(admin, userId)

  // Die Funktion wartet auf laufende Schreiber und sperrt das Konto für neue. Trifft sie trotzdem auf eine Verklemmung (40P01),
  // etwa mit dem nächtlichen Räumlauf, oder läuft ihre Frist ab (57014, 55P03), ist nichts geschehen, und ein zweiter Anlauf genügt.
  let { data: removed, error: dataError } = await admin.rpc('delete_account_data', { p_user_id: userId })
  for (let attempt = 1; attempt < 4 && ['40P01', '40001', '57014', '55P03'].includes(dataError?.code ?? ''); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 200 * attempt))
    ;({ data: removed, error: dataError } = await admin.rpc('delete_account_data', { p_user_id: userId }))
  }
  if (dataError) {
    console.error('delete-account: Fachdaten', dataError.message)
    return json(req, { error: 'delete_failed' }, 500)
  }

  await removeStillActive(admin, userId, teamId)

  // Für andere Geräte desselben Kontos: ab jetzt ist der leere Serverstand kein Abgleichsstand mehr. Gelingt
  // der nächste Schritt, ist der Vermerk mit dem Konto weg. `app_metadata` schreibt nur der Server.
  const { error: flagError } = await admin.auth.admin.updateUserById(userId, { app_metadata: { data_deleted: true } })
  if (flagError) console.error('delete-account: Vermerk am Konto', flagError.message)

  // Erst danach: bricht es beim Entfernen der Dateien ab, steht der Vermerk schon. Und vor dem Abo: Bei einem zweiten
  // Anlauf weiss niemand mehr, welche Athleten es waren.
  await removeFiles(admin, userId, athletes)

  // Die Fachdaten sind weg, jetzt das Abo. Scheitert es, bleibt das Anmeldekonto: Der nächste Anlauf findet das Abo wieder.
  dataDeleted = true
  if (stripeKey) {
    const failed = (what: string, status: number) => blocked(what, status, 502)
    // Stand je Abo, wie Stripe ihn kennt. Über den Kunden werden auch Abos
    // gefunden, deren Zeile ein neueres derselben Stufe übernommen hat.
    const known = new Map<string, unknown>()
    // Auch Kunden ohne Zeile: angelegt an der Kasse, Zahlung noch nicht verarbeitet.
    const found = await findCustomers(userId, stripeKey)
    if (typeof found === 'number') return failed('Kunden suchen', found)
    const customers = [...new Set([...found, ...rows.map((r: { stripe_customer_id?: unknown }) => r.stripe_customer_id).filter((c: unknown): c is string => typeof c === 'string' && c !== '')])]
    // Offene Kassen zuerst schliessen: danach kann nichts mehr neu bezahlt werden.
    const open = await listFor('checkout/sessions?status=open', customers, stripeKey)
    const unbound = await sessionsOf(userId, 'open', stripeKey)
    if (!open || !unbound) return failed('Kassen lesen', 502)
    for (const session of new Map([...open, ...unbound].map((s) => [s.id, s])).values()) {
      if (session.metadata?.user_id !== userId) continue
      const res = await stripePost(`checkout/sessions/${encodeURIComponent(session.id)}/expire`, stripeKey, {})
      // 400: eben bezahlt oder abgelaufen; das Abo steht dann gleich in der Liste, sonst beendet es der Webhook.
      // Alles andere (429, Störung): die Kasse ist vielleicht noch zahlbar, also nichts löschen.
      if (!res.ok && !isMissing(res) && res.status !== 400) return failed('Kasse schliessen', res.status)
    }
    for (const customer of customers) {
      const res = await stripeGet(`subscriptions?customer=${encodeURIComponent(customer as string)}&status=all&limit=100`, stripeKey)
      if (!res.ok && !isMissing(res)) return failed('Abos lesen', res.status)
      for (const sub of (res.body.data ?? []) as { id: string; status?: unknown; metadata?: { user_id?: unknown } }[]) {
        // Nur was nachweislich dieses Konto UND uns meint. Ein Abo aus einer
        // eigenen Zeile ist schon dadurch belegt.
        if (sub.metadata?.user_id === userId && (subscriptions.includes(sub.id) || isOurs(sub, env))) known.set(sub.id, sub.status)
      }
    }
    for (const id of subscriptions) {
      if (known.has(id)) continue
      const res = await stripeGet(`subscriptions/${encodeURIComponent(id)}`, stripeKey)
      if (!res.ok && !isMissing(res)) return failed('Abo lesen', res.status)
      if (res.ok) known.set(id, res.body.status)
    }
    // Eben bezahlt, aber noch nicht eingetragen und ohne gekennzeichneten Kunden. Erst NACH dem Schliessen der offenen
    // Kassen gelesen: was dazwischen bezahlt wurde, steht hier.
    const paid = await sessionsOf(userId, 'complete', stripeKey)
    if (!paid) return failed('Käufe lesen', 502)
    for (const session of paid) {
      const id = (session as { subscription?: unknown }).subscription
      if (typeof id !== 'string' || known.has(id)) continue
      const res = await stripeGet(`subscriptions/${encodeURIComponent(id)}`, stripeKey)
      if (!res.ok && !isMissing(res)) return failed('Abo lesen', res.status)
      if (res.ok && (res.body.metadata as { user_id?: unknown } | undefined)?.user_id === userId) known.set(id, res.body.status)
    }
    for (const [id, status] of known) {
      if (isEnded(status)) continue
      const res = await stripeDelete(`subscriptions/${encodeURIComponent(id)}`, stripeKey)
      if (!res.ok && !isMissing(res)) return failed('Abo beenden', res.status)
      if (res.ok) ended++
    }
  }

  // Der Anmeldedienst antwortet nicht immer beim ersten Mal. Und ein Fehler
  // heisst nicht, dass es den Eintrag noch gibt: ein zweites Fenster kann
  // schneller gewesen sein. Dann ist alles gelöscht und die Antwort «erledigt».
  let authError: { message: string } | null = null
  for (let attempt = 0; attempt < 3; attempt++) {
    authError = (await admin.auth.admin.deleteUser(userId)).error
    if (authError && (await admin.auth.admin.getUserById(userId)).error?.code === 'user_not_found') authError = null
    if (!authError) break
  }
  if (authError) {
    // Die Daten sind bereits weg. Das ist der sichere Halbzustand, aber der
    // Mensch kann sich noch anmelden — er muss erfahren, dass ein zweiter
    // Anlauf nötig ist, statt ein «erledigt» zu lesen.
    console.error('delete-account: Auth-Eintrag', authError.message)
    return json(req, { error: 'auth_delete_failed', data_deleted: true, removed, ...(ended ? { subscriptions_ended: true } : {}) }, 500)
  }

  return json(req, { ok: true, removed }, 200)
})
