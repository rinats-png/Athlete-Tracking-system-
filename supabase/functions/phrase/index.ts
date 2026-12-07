/**
 * Fakten in Fließtext umformulieren (docs/ask-kydon.md).
 *
 * WAS HIER PASSIERT: der Browser schickt Fakten (Schlüssel und Zahlen). Die
 * Funktion prüft, WER fragt (Token), OB das Konto die Stufe hat (Pro und
 * darüber, aus `entitlements`), OB noch Aufrufe im Monat übrig sind
 * (`ai_usage_bump`, 30), und reicht nur die bereinigten Fakten an den
 * Anbieter. Im aktuellen Vertrag kommt eine geprüfte Reihenfolge zurück.
 * Der Browser rendert aus ihr ausschließlich seine eigenen Textvorlagen.
 *
 * NIE im Protokoll und nie gespeichert: Fakten und Antworttext. Geheimnisse
 * (ANTHROPIC_API_KEY) liegen nur in der Umgebung der Funktion.
 *
 * Anbieter und Region: ANTHROPIC_BASE_URL (Standard: die EU-Adresse, die der
 * Inhaber des Kontos festlegt) und ANTHROPIC_MODEL.
 */

// @ts-expect-error — Deno-Modulauflösung; diese Datei läuft nicht im Browser-Bau.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { allowedOrigins, corsFor } from '../_shared/stripe.ts'
import { AI_CONSENT_VERSION, buildFactOrderPrompt, buildPrompt, FACT_ORDER_VERSION, isKind, isLocale, MONTHLY_LIMIT, monthKey, PHRASE_KINDS_ENABLED, PHRASE_PRODUCTS, sanitizeFacts, validateFactOrder } from '../_shared/phrase.ts'

// @ts-expect-error — Deno steht nur zur Laufzeit der Edge Function bereit.
const env = (key: string): string => Deno.env.get(key) ?? ''

const ORIGINS = allowedOrigins(env('APP_ORIGIN'))
const UPSTREAM_TIMEOUT_MS = 8_000
const json = (req: Request, body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsFor(req, ORIGINS), 'Content-Type': 'application/json' } })

// @ts-expect-error — Deno-Laufzeit.
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsFor(req, ORIGINS) })
  if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405)

  const auth = req.headers.get('Authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return json(req, { error: 'unauthorized' }, 401)

  const url = env('SUPABASE_URL')
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
  const apiKey = env('ANTHROPIC_API_KEY')
  const baseUrl = env('ANTHROPIC_BASE_URL')
  const model = env('ANTHROPIC_MODEL')
  if (!url || !serviceKey || !apiKey || !baseUrl || !model) {
    console.error('phrase: Umgebung unvollständig')
    return json(req, { error: 'server_misconfigured' }, 500)
  }

  const asCaller = createClient(url, env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: userData, error: userError } = await asCaller.auth.getUser()
  const userId: string | undefined = userData?.user?.id
  if (userError || !userId) return json(req, { error: 'unauthorized' }, 401)

  let body: { kind?: unknown; locale?: unknown; facts?: unknown; responseVersion?: unknown } = {}
  try {
    body = await req.json()
  } catch {
    return json(req, { error: 'bad_request' }, 400)
  }
  const facts = sanitizeFacts(body.facts)
  if (!isKind(body.kind) || !isLocale(body.locale) || !facts) return json(req, { error: 'bad_request' }, 400)
  if (body.responseVersion != null && body.responseVersion !== FACT_ORDER_VERSION) return json(req, { error: 'bad_request' }, 400)
  const structured = body.responseVersion === FACT_ORDER_VERSION

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })

  // Stufe: Pro oder darüber, aktiv oder in der Testphase.
  const { data: rows, error: readError } = await admin.from('entitlements').select('product').eq('user_id', userId).in('status', ['active', 'trialing'])
  if (readError) return json(req, { error: 'read_failed' }, 500)
  if (!((rows ?? []) as { product: string }[]).some((r) => PHRASE_PRODUCTS.includes(r.product))) return json(req, { error: 'not_entitled' }, 403)

  // Trainerentwürfe über Athleten: gesperrt bis zum Nachtrag des AV-Vertrags.
  if (!PHRASE_KINDS_ENABLED.includes(body.kind)) return json(req, { error: 'kind_disabled' }, 403)

  // Einwilligung (Art. 6 Abs. 1 lit. a, Art. 7 DSGVO): gültig für DIESE Fassung
  // und nicht widerrufen — sonst geht nichts an den Anbieter.
  const { data: consent, error: consentError } = await admin
    .from('ai_consents')
    .select('version, withdrawn_at, age_confirmed')
    .eq('user_id', userId)
    .maybeSingle()
  if (consentError) return json(req, { error: 'read_failed' }, 500)
  if (!consent || consent.version !== AI_CONSENT_VERSION || consent.withdrawn_at != null || consent.age_confirmed !== true) {
    return json(req, { error: 'no_consent', version: AI_CONSENT_VERSION }, 403)
  }

  // Monatsgrenze: erst zählen, dann fragen. Ein Fehler beim Anbieter kostet einen Aufruf, nie mehr.
  const { data: calls, error: bumpError } = await admin.rpc('ai_usage_bump', { p_user: userId, p_month: monthKey(new Date()), p_limit: MONTHLY_LIMIT })
  if (bumpError) return json(req, { error: 'read_failed' }, 500)
  if (calls == null) return json(req, { error: 'limit_reached', limit: MONTHLY_LIMIT }, 429)

  const { system, user } = structured ? buildFactOrderPrompt(body.kind, body.locale, facts) : buildPrompt(body.kind, body.locale, facts)
  let result: unknown
  try {
    const upstream = await fetch(`${baseUrl.replace(/\/$/, '')}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: 300, system, messages: [{ role: 'user', content: user }] }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
    if (!upstream.ok) return json(req, { error: 'upstream_failed' }, 502)
    result = await upstream.json()
  } catch {
    return json(req, { error: 'upstream_unavailable' }, 502)
  }
  const content = (result as { content?: unknown } | null)?.content
  if (!Array.isArray(content)) return json(req, { error: 'upstream_failed' }, 502)
  const text = content.flatMap((item) => item?.type === 'text' && typeof item.text === 'string' ? [item.text] : []).join(' ').trim()
  if (!text || text.length > 1200) return json(req, { error: 'upstream_failed' }, 502)
  if (structured) {
    let selection: unknown
    try { selection = JSON.parse(text) } catch { return json(req, { error: 'invalid_selection' }, 502) }
    if (!validateFactOrder(selection, facts)) return json(req, { error: 'invalid_selection' }, 502)
    return json(req, { selection, used: calls, limit: MONTHLY_LIMIT }, 200)
  }
  return json(req, { text, used: calls, limit: MONTHLY_LIMIT }, 200)
})
