import { recalledGone, noteGone, NOBODY, type Gone, type GoneNote } from '@/domain/goneAthletes'
import type { StoredData } from './localStore'
import { STORAGE_PREFIX } from './migrateStorage'
import { storeIsForeign, tabAccount } from '@/lib/supabase/syncState'

/**
 * Wer aus dem Bestand verschwunden ist und wer dort eine neue Kennung hat, über ein Neuladen hinweg
 * (`domain/goneAthletes.ts`). Je Konto, denn es stehen Namen darin; geht mit
 * «Gerät leeren», mit dem Konto und nach zwei Tagen von selbst. Kein Teil des
 * Bestands: nichts davon wird abgeglichen oder ausgegeben.
 */
const EMPTY: GoneNote = { shown: null, people: [], renamed: [] }
const keyNow = (): string | null => {
  const account = tabAccount()
  return account && !storeIsForeign() ? `${STORAGE_PREFIX}gone.v1:${account}` : null
}

function read(key: string): GoneNote {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<GoneNote> | null
    const people = Array.isArray(raw?.people) ? raw.people.filter((p) => typeof p?.since === 'string' && typeof p.person?.id === 'string' && p.person.profile != null) : []
    const renamed = Array.isArray(raw?.renamed) ? raw.renamed.filter((r) => [r?.since, r?.from, r?.to].every((x) => typeof x === 'string')) : []
    return { shown: typeof raw?.shown === 'string' ? raw.shown : null, people, renamed }
  } catch {
    return EMPTY
  }
}

/** `null` nimmt den Vermerk weg. */
function write(key: string, note: GoneNote | null): void {
  try {
    if (note && note.people.length + note.renamed.length > 0) localStorage.setItem(key, JSON.stringify(note))
    else localStorage.removeItem(key)
  } catch {
    /* Kein Platz: dann gilt es nur für dieses Fenster. */
  }
}

/** Beim Start. Räumt weg, was abgelaufen oder wieder da ist. */
export function recallGone(store: StoredData): Gone {
  const key = keyNow()
  if (!key) return NOBODY
  const note = read(key)
  if (note.people.length + note.renamed.length === 0) return NOBODY
  const gone = recalledGone(note, store, new Date().toISOString())
  write(key, { shown: gone.shown, people: note.people.filter((p) => gone.people.some((g) => g.id === p.person.id)), renamed: note.renamed.filter((r) => gone.renamed[r.from] === r.to) })
  return gone
}

/** Nach jeder Änderung; `NOBODY` heisst: der Bestand hat neu begonnen. */
export function rememberGone(before: Gone, after: Gone): void {
  const key = keyNow()
  if (!key) return
  write(key, after === NOBODY ? null : noteGone(read(key), before, after, new Date().toISOString()))
}
