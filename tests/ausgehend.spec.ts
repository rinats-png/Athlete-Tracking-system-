import { expect, test } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { grantConsent } from '../src/domain/health'
import { stubSession } from './helpers'
import { schreibaufrufe } from './schreibaufrufe'
import { Geraet, KernServer, type Kern } from './syncKern'
import { TRAINER, USER, filledStore } from './syncServer'

/**
 * Das Tor für ausgehende Schreibaufrufe (`lib/supabase/outgoing.ts`): Inhalte
 * des Bestands gehen nur unter dem Konto hinaus, dem er gehört, und ein Reiter
 * handelt nur für das Konto, unter dem er geöffnet wurde.
 *
 * Gegen den nachgestellten Server: belegt, was die App sendet.
 */

type Wege = Kern['nebenwege']
type Weg = [name: string, traegt: 'store' | 'account', ruf: (w: Wege) => Promise<unknown>]

const HEUTE = new Date().toISOString().slice(0, 10)
const TEILEN = { done: true, results: true, hr: false }
let schluessel = ''

const WEGE: Weg[] = [
  ['Kalender-Abo einschalten', 'store', (w) => w.enableFeed('BEGIN:VEVENT')],
  ['Kalender-Abo nachführen', 'store', (w) => w.updateFeed('BEGIN:VEVENT')],
  ['Kalender-Abo beenden', 'account', (w) => w.disableFeed()],
  ['Fälligkeit melden', 'store', (w) => w.syncPushDue('2027-03-01')],
  ['Fälligkeit löschen', 'store', (w) => w.syncPushDue(null)],
  ['Wettkampf melden', 'store', (w) => w.syncPushAgenda('competition', '2027-03-01')],
  ['Trainingszeiten melden', 'store', (w) => w.syncPushTraining([new Date('2027-03-01T08:00:00Z')])],
  ['Push: Trainer benachrichtigen', 'account', (w) => w.saveNotifyCoach(false)],
  ['Push an Athleten', 'account', (w) => w.sendCoachPush(['x'], 'Text')],
  ['Plan zuweisen', 'store', (w) => w.offerAssignment('x', 'Plan', {}, true)],
  ['Plan annehmen', 'store', (w) => w.respondAssignment('x', true, TEILEN)],
  ['Plan ablehnen', 'account', (w) => w.respondAssignment('x', false, TEILEN)],
  ['Erledigtes melden', 'store', (w) => w.reportCompletion('x', { key: 's', day: HEUTE, durationMin: 30, rpe: 5, avgHr: null, maxHr: null })],
  ['Verschobenes melden', 'store', (w) => w.reportMoves('x', [])],
  ['Freigabe am Plan', 'account', (w) => w.setShares('x', TEILEN)],
  ['Freigaben mit Nachweis', 'account', (w) => w.setAllShares('x', TEILEN, false)],
  ['Freigabe der Sätze', 'account', (w) => w.setDetailsShare('x', false)],
  ['Zuweisung zurückziehen', 'account', (w) => w.withdrawAssignment('x')],
  ['Check-ins teilen', 'store', (w) => w.publishCheckins([{ day: HEUTE, energy: 3, soreness: 3, stress: 3 }])],
  ['Check-ins zurücknehmen', 'account', (w) => w.withdrawCheckins()],
  ['Gesundheit freigeben', 'store', (w) => w.shareCategory('athlete-1', 'lab', grantConsent(filledStore().athletes[0].health, 'lab', `${HEUTE}T08:00:00.000Z`), 'coach')],
  ['Freigabe entziehen', 'account', (w) => w.revokeShare('athlete-1', 'lab', 'coach')],
  ['Freigabe nach einem Widerruf zurückziehen', 'account', async (w) => {
    w.noteRetraction('athlete-1', 'lab')
    return w.retractShares(() => filledStore())
  }],
  ['Schlüsselpaar anlegen', 'account', async (w) => w.ensureEnvelope((await w.deriveKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ', w.newSalt()))!)],
  ['Phrase anlegen', 'account', (w) => w.createHealthKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ')],
  ['Phrase ersetzen: leert den Serverstand', 'store', (w) => w.resetHealthKey('ABCD-EFGH-JKLM-NPQR-STUV-WXYZ')],
  ['Gesundheit vom Server löschen', 'account', (w) => w.dropHealthOnServer()],
  ['Serverstand löschen', 'store', (w) => w.dropServerCopy()],
  ['Gesundheitsangaben: einwilligen', 'account', (w) => w.setSensitiveConsent(true, 'self', true)],
  ['Gesundheitsangaben: widerrufen', 'account', (w) => w.setSensitiveConsent(false, 'self', false)],
  ['Sprachmodell: einwilligen', 'account', (w) => w.grantAiConsent(true)],
  ['Sprachmodell: widerrufen', 'account', (w) => w.withdrawAiConsent()],
  ['AV-Vertrag annehmen', 'account', (w) => w.acceptDpa('1')],
  ['Rolle speichern', 'account', (w) => w.writeServerRole('coach', true)],
  ['Team anlegen', 'account', (w) => w.createTeam('Team')],
  ['Stufe wechseln', 'account', (w) => w.applyPlanChange('pro')],
  ['Kasse', 'account', (w) => w.startCheckout('pro', 'yearly')],
  ['Kundenportal', 'account', (w) => w.openBillingPortal()],
  ['Konto löschen', 'account', (w) => w.deleteAccount()],
]

interface Anfrage { method: string; url: string; body: string }

/** RPCs, die nur lesen. */
const LESEND = /rpc\/(envelope_public_of|my_pool_owner)$/

/** Was das angemeldete Konto gerade freigegeben hat. */
const FREIGABE = [{ coach_id: 'coach', athlete_id: 'athlete-1', category: 'lab', envelope: 'x', updated_at: '2026-12-01T08:00:00.000Z' }]

class Lauscher extends KernServer {
  geschrieben: Anfrage[] = []
  anfragen = 0
  /** Vor der n-ten Anfrage seit dem Zurücksetzen. */
  davor: ((n: number) => void) | null = null
  async request(user: string, input: string | { url: string }, init: RequestInit = {}): Promise<Response> {
    const url = typeof input === 'string' ? input : input.url
    const method = (init.method ?? 'GET').toUpperCase()
    this.davor?.(this.anfragen++)
    if (url.includes('/auth/v1/')) return super.request(user, input, init)
    const pfad = new URL(url).pathname
    if (method !== 'GET' && !LESEND.test(pfad)) this.geschrieben.push({ method, url, body: String(init.body ?? '') })
    const answer = pfad.endsWith('envelope_public_of') ? schluessel : pfad.includes('/rpc/') ? true : pfad.includes('/functions/') ? { ok: true, url: 'https://x' } : method !== 'GET' ? [{}] : pfad.endsWith('/accounts') ? {} : pfad.endsWith('/health_shares') ? FREIGABE : []
    return new Response(JSON.stringify(answer), { status: 200, headers: { 'content-type': 'application/json' } })
  }
}

const anmelden = (g: Geraet, user: string) => g.speicher.setItem('kydon.auth', JSON.stringify(stubSession(undefined, user)))

/** A arbeitet hier. */
async function vonA() {
  const server = new Lauscher()
  const a = await Geraet.neu(server, filledStore(), USER)
  a.k.openTabFor(USER)
  a.k.claimStore(USER)
  a.speicher.setItem('kydon.push.v1', 'on')
  a.speicher.setItem('kydon.calendarFeed.v1', JSON.stringify({ titles: 'neutral', active: { userId: USER, token: 'geheim-a', fingerprint: null, uploadedAt: 0 } }))
  schluessel ||= (await a.k.nebenwege.generateEnvelopeKeys())!.publicKeyB64
  server.geschrieben = []
  return { server, a }
}

/** Danach meldet sich am selben Gerät B an. */
async function dannB() {
  const { server, a } = await vonA()
  const b = await Geraet.neu(server, null, TRAINER, a)
  b.k.openTabFor(TRAINER)
  b.speicher.setItem('kydon.calendarFeed.v1', JSON.stringify({ titles: 'neutral', active: { userId: TRAINER, token: 'geheim-b', fingerprint: null, uploadedAt: 0 } }))
  return { server, a, b }
}

const ruf = (weg: Weg, g: Geraet) => weg[2](g.k.nebenwege).catch(() => undefined)

for (const weg of WEGE) {
  const [name, traegt] = weg
  test.describe(name, () => {
    test('im eigenen Bestand geht es hinaus', async () => {
      const { server, a } = await vonA()
      await ruf(weg, a)
      expect(server.geschrieben.length).toBeGreaterThan(0)
      expect(JSON.stringify(server.geschrieben)).not.toContain(TRAINER)
    })

    test(traegt === 'store' ? 'vor dem Bestand von A geht unter B nichts hinaus' : 'B handelt an seinem eigenen Konto, auch vor dem Bestand von A', async () => {
      const { server, b } = await dannB()
      await ruf(weg, b)
      if (traegt === 'store') expect(server.geschrieben).toEqual([])
      else expect(server.geschrieben.length).toBeGreaterThan(0)
      expect(JSON.stringify(server.geschrieben)).not.toContain(USER)
    })

    test('ein Reiter von A schreibt nichts in das Konto von B, das inzwischen angemeldet ist', async () => {
      const { server, a } = await dannB()
      await ruf(weg, a)
      expect(server.geschrieben).toEqual([])
    })

    test('meldet sich B an, während A auf den Server wartet, geht danach nichts mehr hinaus', async () => {
      const probe = await vonA()
      probe.server.davor = () => {}
      probe.server.anfragen = 0
      await ruf(weg, probe.a)
      for (let at = 0; at < probe.server.anfragen; at++) {
        const { server, a } = await vonA()
        let danach = Infinity
        server.anfragen = 0
        server.davor = (n) => {
          if (n !== at) return
          anmelden(a, TRAINER)
          // Diese Anfrage ist schon unterwegs; gezählt wird, was nach ihr kommt.
          queueMicrotask(() => (danach = server.geschrieben.length))
        }
        await ruf(weg, a)
        expect(server.geschrieben.slice(danach), `Anmeldung bei Anfrage ${at + 1}`).toEqual([])
      }
    })
  })
}

test('KI-Einwilligung: je Konto; der wartende Widerruf von A geht erst hinaus, wenn A wieder angemeldet ist', async () => {
  const { server, a } = await vonA()
  expect(await a.k.grantAiConsent(true)).toBe(true)
  expect(a.k.aiConsentState()).toBe('granted')
  a.plan = () => 'offline'
  expect(await a.k.withdrawAiConsent()).toBe(false)
  expect(a.k.aiConsentState()).toBe('withdrawn')
  a.plan = null

  let b = await Geraet.neu(server, null, TRAINER, a)
  b.k.openTabFor(TRAINER)
  server.geschrieben = []
  await b.k.retryPendingWithdrawal()
  expect(server.geschrieben).toEqual([])
  expect(b.k.aiConsentState(), 'die Wahl von A ist nicht die von B').toBe('unset')
  expect(await b.k.grantAiConsent(true)).toBe(true)
  // B bekommt seinen eigenen Platz; der Widerruf von A bleibt stehen.
  b = await b.anmelden(TRAINER)
  await b.k.retryPendingWithdrawal()
  expect(server.geschrieben.map((r) => [r.method, r.body.includes(TRAINER)])).toEqual([['POST', true]])
  expect(b.k.aiConsentState()).toBe('granted')

  const again = await a.anmelden(USER)
  expect(again.k.aiConsentState()).toBe('withdrawn')
  server.geschrieben = []
  await again.k.retryPendingWithdrawal()
  expect(server.geschrieben.map((r) => [r.method, new URL(r.url).searchParams.get('user_id')])).toEqual([['PATCH', `eq.${USER}`]])
  server.geschrieben = []
  await again.k.retryPendingWithdrawal()
  expect(server.geschrieben, 'einmal genügt').toEqual([])
})

test('KI-Einwilligung aus einer älteren Fassung, ohne Konto: sie gehört dem Besitzer des Bestands', async () => {
  const { server, a } = await vonA()
  const alt = JSON.stringify({ state: 'withdrawn', version: '2026-10-11', at: '2026-12-01T10:00:00.000Z', serverPending: true })
  a.speicher.setItem('kydon.ai.consent.v1', alt)
  let b = await Geraet.neu(server, null, TRAINER, a)
  b.k.openTabFor(TRAINER)
  expect(b.k.aiConsentState()).toBe('unset')
  await b.k.retryPendingWithdrawal()
  expect(server.geschrieben).toEqual([])
  b = await b.anmelden(TRAINER)
  expect(b.k.aiConsentState()).toBe('unset')
  await b.k.retryPendingWithdrawal()
  expect(server.geschrieben).toEqual([])
  const again = await a.anmelden(USER)
  expect(again.k.aiConsentState()).toBe('withdrawn')
  await again.k.retryPendingWithdrawal()
  expect(server.geschrieben.length).toBe(1)
})

/** Legt am Konto etwas an, ohne Inhalt aus dem Bestand. */
const NEU = ['Push: Trainer benachrichtigen']
test('halb gelöschtes Konto: nichts Neues geht hinauf, Widerrufen geht, nach «weiter nutzen» geht alles (KL-1)', async () => {
  for (const weg of WEGE) {
    const [name, traegt] = weg
    const { server, a } = await vonA()
    server.ohneB = true
    server.halfDeleted = true
    await ruf(weg, a)
    if (traegt === 'store' || NEU.includes(name)) expect(server.geschrieben, name).toEqual([])
    else expect(server.geschrieben.length, name).toBeGreaterThan(0)
    if (traegt !== 'store') continue
    a.speicher.setItem('kydon.account.deleting.v1', JSON.stringify({ user: USER, at: 1, partial: true, resumed: true }))
    await ruf(weg, a)
    expect(server.geschrieben.length, `${name}, bewusst weiter genutzt`).toBeGreaterThan(0)
  }
})

test('halb gelöschtes Konto mit Migration B: der alte Vermerk sperrt nach «weiter nutzen» kein Gerät', async () => {
  const { server, a } = await vonA()
  server.halfDeleted = true
  server.deletedAt = '2026-12-01T08:00:00.000Z'
  await a.k.nebenwege.publishCheckins([{ day: HEUTE, energy: 3, soreness: 3, stress: 3 }])
  expect(server.geschrieben.length).toBe(1)
})

test('Check-ins aus dem Bestand des Teams gehen nicht als eigene hinaus, zurücknehmen geht', async () => {
  const { server, a } = await vonA()
  a.speicher.setItem('kydon.sync.v1', JSON.stringify({ ...JSON.parse(a.speicher.getItem('kydon.sync.v1') ?? '{}'), pool: 'inhaber' }))
  expect(await a.k.nebenwege.publishCheckins([{ day: HEUTE, energy: 3, soreness: 3, stress: 3 }])).toBe('not_own_store')
  expect(server.geschrieben).toEqual([])
  expect(await a.k.nebenwege.withdrawCheckins()).toBe('ok')
  expect(server.geschrieben.length).toBe(1)
})

test('die geheime Adresse des Abos von A sieht B nicht', async () => {
  const { a } = await vonA()
  anmelden(a, TRAINER)
  expect(a.k.nebenwege.readFeedLocal().active).toBeNull()
  anmelden(a, USER)
  expect(a.k.nebenwege.readFeedLocal().active?.token).toBe('geheim-a')
})

/* ---------- Kein Schreibaufruf am Tor vorbei ---------- */

/** Ohne Tor, mit Grund. */
const AUSNAHMEN: Record<string, string> = {
  'lib/supabase/sync.ts': 'der Abgleich prüft seine Bindung selbst (`holds`)',
  'lib/supabase/healthSync.ts': 'der verschlüsselte Abgleich prüft seine Bindung selbst (`holds`)',
  'lib/supabase/sensitiveConsent.ts': 'nur der Vermerk «geräumt» (`markCleared`): Teil des Abgleichs, der seine Bindung selbst prüft',
  'lib/supabase/consentGrant.ts': 'schreibt nur mit dem `send` des Tors, das der Aufrufer mitgibt (geprüft im nächsten Fall)',
  'lib/supabase/accountRole.ts': 'fragt `mayLeave` selbst, wegen der Frist je Anfrage',
  'lib/supabase/auth.ts': 'Konto löschen: fragt `mayLeave` selbst; Abmelden: meldet nur das eigene Gerät vom Push ab',
  'lib/analytics.ts': 'anonyme Zählung, ohne Konto und ohne Inhalte des Bestands',
}
const NUR_LESEN = ['my_coaches', 'envelope_public_of', 'coach_shared_checkins', 'coach_plan_moves', 'coach_plan_progress', 'push_my_athletes', 'my_coach_plan_grant', 'my_coach_status', 'is_analytics_admin', 'my_pool_owner', 'my_account_deletion', 'my_data_deleted_at', 'team_goal_board', 'linked_to_coach']
/** Auswertung der Betreiber: lesend, Name als Variable. */
const LESENDE_DATEIEN = ['lib/supabase/analyticsAdmin.ts']

test('jeder Schreibaufruf an den Dienst geht durch das Tor oder steht hier mit Grund', () => {
  const root = path.resolve(import.meta.dirname, '../src')
  const files = readdirSync(root, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f))
  const past: string[] = []
  const used = new Set<string>()
  let through = 0
  for (const file of files) {
    for (const call of schreibaufrufe(readFileSync(path.join(root, file), 'utf-8'), file)) {
      if (call.imTor) {
        through++
        continue
      }
      if (NUR_LESEN.includes(call.name) || LESENDE_DATEIEN.includes(file)) continue
      if (AUSNAHMEN[file]) used.add(file)
      else past.push(`${file}: ${call.text}`)
    }
  }
  expect(past).toEqual([])
  expect([...used].sort(), 'jede Ausnahme wird noch gebraucht').toEqual(Object.keys(AUSNAHMEN).sort())
  expect(through).toBeGreaterThan(30)
})

test('eine Zusage schreibt nur, wer ihr das Tor mitgibt', () => {
  const root = path.resolve(import.meta.dirname, '../src')
  const mit: string[] = []
  for (const file of readdirSync(root, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('consentGrant.ts'))) {
    const text = readFileSync(path.join(root, file), 'utf-8')
    for (const m of text.matchAll(/writeGrant\(([^,]*),/g)) mit.push(`${file}: ${m[1]}`)
    if (/writeGrant\(send,/.test(text)) expect(text, file).toContain("const send = through('account', supabase, userId)")
  }
  expect(mit.sort()).toEqual(['lib/aiConsent.ts: out.send', 'lib/supabase/sensitiveConsent.ts: send'])
})
