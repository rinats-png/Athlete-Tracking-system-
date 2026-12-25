import { grantsStanding, grantsUnder, hasConsent, labelled, mergeConsents, withoutHeld } from '@/domain/healthConsent'
import { importPublicKey, newShareKey, sealKey, sealPayload } from '@/lib/health/envelope'
import { sharePayload } from '@/lib/health/share'
import { contentsOf, mergeNotes, type ShareNote } from '@/lib/health/shareNotes'
import type { StoredHealth } from '@/lib/store/localStore'
import type { HealthCategory } from '@/lib/store/schema'
import { sha256Hex } from './calendarFeed'
import { readMemory, remember } from './healthMemory'
import { readServerMeta, writeServerMeta } from './healthMetaRow'
import { rowId } from './healthRowId'
import { lostEntries } from './healthRun'
import type { Outgoing } from './outgoing'
import { noteRemoval, noteRetraction, removedSince, removedSoFar, retractionCount } from './retractionQueue'

/**
 * Eine Abschrift für den Trainer verschliessen und ablegen: beim Freigeben und
 * wenn ein gelöschter Eintrag aus einer laufenden Freigabe muss.
 *
 * ZUERST DER VERMERK, DANN DIE FREIGABE: unter welcher Zusage sie entsteht und
 * was darin steht, liegt am Server, bevor es sie gibt (`lib/health/shareNotes.ts`).
 * Dabei zeigt sich auch, ob ein anderes Gerät die Zusage widerrufen hat, und dann
 * entsteht keine. Danach noch einmal nachsehen: kam der Widerruf, während sie
 * unterwegs war, nimmt dieses Gerät sie selbst zurück; wurde ein Eintrag daraus
 * gelöscht, legt es sie gleich ohne ihn ab.
 */
export type CopyOutcome = 'ok' | 'changed' | 'failed' | 'no_coach_key' | 'overtaken'

export interface Copy {
  athleteId: string
  category: HealthCategory
  coachId: string
  /** Von wann sie ist. Eine gekürzte behält ihr Datum. */
  takenAt: string
  /** Der Umschlag der Freigabe, die bis dahin läuft (`ShareNote.over`). */
  over?: string
  /** Wie viel gelöscht war, als `health` gelesen wurde (`removedSoFar`). */
  since: number
}
/** Schreibt die Zeile. `[]`: sie steht nicht mehr so da wie gelesen. */
type Write = (row: { envelope: string; payload: string }) => PromiseLike<{ data: { updated_at?: unknown }[] | null; error: unknown }>

export async function placeCopy(out: Outgoing, health: StoredHealth, copy: Copy, write: Write, keep: (entry: unknown) => boolean = () => true): Promise<CopyOutcome> {
  const { athleteId, category, coachId, takenAt, over } = copy
  const { userId: uid } = out
  if (!hasConsent(health, category)) return 'changed'
  const count = retractionCount(uid)

  const { data: coachKey, error: unreachable } = await out.supabase.rpc('envelope_public_of', { p_coach_id: coachId })
  if (unreachable) return 'failed'
  const recipient = typeof coachKey === 'string' && coachKey ? await importPublicKey(coachKey) : null
  if (!recipient) return 'no_coach_key'
  const shareKey = await newShareKey()
  if (!shareKey) return 'failed'
  const envelope = await sealKey(recipient, shareKey)
  // Nur, was gilt: Zurückgehaltenes wartet auf eine Antwort.
  const given = withoutHeld(labelled(health))
  const whole = sharePayload(given, category, takenAt)
  // Und nichts, was im Konto vielleicht gelöscht ist (`healthMissing.ts`).
  const lost = lostEntries(athleteId, category)
  const content = { ...whole, entries: whole.entries.filter((entry) => keep(entry) && !lost.has((entry as { id: string }).id)) }
  const payload = await sealPayload(shareKey, content)
  if (!envelope || !payload) return 'failed'

  const note: ShareNote = { e: await sha256Hex(envelope), category, coachId, grants: grantsUnder(given, category), n: 1, at: takenAt, has: contentsOf(content.entries), ...(over ? { over } : {}) }
  const noted = await noteCopy(out, athleteId, health, note)
  if (noted !== 'ok') return noted

  const { data, error } = await write({ envelope, payload })
  if (error || !data) return 'failed'
  if (!data[0]) return 'overtaken'
  const stands = retractionCount(uid) === count && (await stillStands(out, athleteId, note))
  const now = removedSoFar(uid)
  const gone = new Set(removedSince(uid, copy.since, athleteId, category))
  const has = (entry: unknown) => gone.has((entry as { id: string }).id)
  if (stands && !content.entries.some(has)) return 'ok'
  if (stands) {
    const mine = String(data[0].updated_at)
    const again = await placeCopy(
      out,
      health,
      { ...copy, over: note.e, since: now },
      (row) => out.send((db) => db.from('health_shares').update(row).eq('owner_id', uid).eq('coach_id', coachId).eq('athlete_id', rowId(athleteId)).eq('category', category).eq('updated_at', mine).select('updated_at')),
      (entry) => keep(entry) && !has(entry),
    )
    // Steht dort inzwischen eine andere, ist diese weg.
    if (again === 'ok' || again === 'overtaken') return 'ok'
    if (again === 'failed') {
      // Ohne Antwort: gekürzt wird sie beim nächsten Durchgang (`shareRetraction.ts`).
      noteRemoval(athleteId, category, [...gone])
      return again
    }
  }
  const { error: left } = await out.send((db) =>
    db.from('health_shares').delete().eq('owner_id', uid).eq('coach_id', coachId).eq('athlete_id', rowId(athleteId)).eq('category', category).eq('updated_at', data[0].updated_at),
  )
  if (left) noteRetraction(athleteId, category, [note.e])
  return 'changed'
}

const valid = (consents: StoredHealth['consents'], note: ShareNote): boolean => grantsStanding(consents.find((c) => c.category === note.category), note.grants).every((s) => s === 'valid')

/** Den Vermerk auf dem Gerät und, wo die Phrase da ist, am Server ablegen. `changed`: dort gilt die Zusage nicht mehr. */
async function noteCopy(out: Outgoing, athleteId: string, health: StoredHealth, note: ShareNote): Promise<'ok' | 'changed' | 'failed'> {
  for (let i = 0; i < 6; i++) {
    const memory = readMemory(out.userId)[athleteId]
    const there = await readServerMeta(out.supabase, out.userId, athleteId)
    if (there === 'failed') return 'failed'
    const consents = mergeConsents(mergeConsents(health.consents, memory?.consents ?? []), there?.meta.consents ?? [])
    if (!valid(consents, note)) return 'changed'
    const known = mergeNotes(memory?.shares, there?.meta.shares)
    const shares = mergeNotes(known, [{ ...note, n: 1 + Math.max(0, ...known.map((x) => x.n)) }])
    remember(athleteId, { consents, shares }, out.userId)
    if (!there) return 'ok'
    const wrote = await writeServerMeta(out, athleteId, there, { ...there.meta, consents, shares })
    if (wrote === 'failed') return 'failed'
    if (wrote) return 'ok'
  }
  return 'failed'
}
/** Ob die Zusage hinter der Freigabe noch gilt. Ohne Antwort entscheidet der nächste Vergleich. */
async function stillStands(out: Outgoing, athleteId: string, note: ShareNote): Promise<boolean> {
  const there = await readServerMeta(out.supabase, out.userId, athleteId)
  return valid(mergeConsents(readMemory(out.userId)[athleteId]?.consents ?? [], there && there !== 'failed' ? there.meta.consents : []), note)
}
