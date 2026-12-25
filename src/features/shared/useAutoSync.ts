import { askingFirst, onAskFirst } from '@/lib/supabase/askFirst'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { hasStoredSession, onSessionLost, sessionLost } from '@/lib/supabase/session'
import { onUnsentChange, readUnsent } from '@/lib/store/unsent'
import { onSyncPreferenceChange, syncEnabled } from '@/lib/supabase/syncPreference'
import { onSyncStateChange, readSyncState, storeIsForeign } from '@/lib/supabase/syncState'

/**
 * Der automatische Abgleich.
 *
 * KYDON braucht ein Konto, und mit dem Konto gleicht das Gerät von selbst ab:
 * kurz nach dem Start, einige Sekunden nach jeder Änderung, sobald das Netz
 * zurück ist und wenn die App nach einer Weile wieder in den Vordergrund
 * kommt. Gemessen wird trotzdem zuerst auf dem Gerät — der Abgleich läuft
 * hinterher und hält niemanden auf (Regel 3: Messen geht ohne Netz).
 *
 * WAS NICHT ABGEGLICHEN WIRD: die Demo (Beispieldaten gehören in kein Konto)
 * und alles, solange der Abgleich im Profil ausgeschaltet ist.
 *
 * Der Abgleich selbst (`lib/supabase/sync`) wird erst beim ersten Lauf
 * nachgeladen; das Startpaket trägt nur diese Steuerung.
 *
 * Zurück kommt, was der Mensch wissen muss — und nur das. Ein fehlendes Netz
 * ist kein Hinweis wert, es ist der Normalfall in der Halle.
 */
export type SyncAttention = null | 'signedOut' | 'conflict' | 'otherAccount' | 'unreadable' | 'newerVersion' | 'updateRequired' | 'storageFull' | 'held' | 'askFirst' | 'plans' | 'unsent' | 'unsentDeleted'

/** Was zuletzt gesichert wurde: ein gewechselter Bestand oder ein anderswo gelöschter Athlet. */
function unsentKind(): 'unsent' | 'unsentDeleted' | null {
  const last = readUnsent().at(-1)
  return last ? (last.deleted ? 'unsentDeleted' : 'unsent') : null
}

const START_DELAY_MS = 2_000
const AFTER_CHANGE_MS = 12_000
const REVISIT_MS = 5 * 60_000
/** Nach einem gescheiterten Lauf: erneut nach 15 s, dann doppelt so lange, höchstens 15 min. */
const RETRY_MS = 15_000
const RETRY_MAX_MS = 15 * 60_000

export function useAutoSync(): SyncAttention {
  const { mode, store, syncTarget } = useAppData()
  const [enabled, setEnabled] = useState(syncEnabled)
  // Offene Entscheidungen eines anderen Kontos sind nicht die des angemeldeten.
  const [attention, setAttention] = useState<SyncAttention>(() =>
    storeIsForeign() ? 'otherAccount' : readSyncState().conflicts.length > 0 ? 'conflict' : null,
  )

  // Der Dienst hat die Sitzung beendet: das zeigt sich mitten im Betrieb und
  // auch ohne einen Lauf des Abgleichs.
  const [lost, setLost] = useState(sessionLost)
  useEffect(() => onSessionLost(() => setLost(true)), [])
  const [unsent, setUnsent] = useState(unsentKind)
  useEffect(() => onUnsentChange(() => setUnsent(unsentKind())), [])

  const running = useRef(false)
  const again = useRef(false)
  const timer = useRef<number | null>(null)
  const lastRun = useRef(0)
  const first = useRef(true)
  const failures = useRef(0)

  /** Der letzte vollständige Abgleich, als der Speicher nicht reichte oder ein anderes Fenster ihn hielt. */
  const fullSince = useRef<string | null>(null)

  // Ein Konflikt entsteht oder löst sich auch im Profil (SyncPanel) und in anderen Läufen;
  // ein voller Speicher ist erledigt, sobald irgendeiner davon ganz durch ist.
  useEffect(
    () =>
      onSyncStateChange(() => {
        const { conflicts, lastSyncedAt } = readSyncState()
        setAttention((now) => (now == null || now === 'conflict' || ((now === 'storageFull' || now === 'held') && lastSyncedAt !== fullSince.current) ? (conflicts.length > 0 ? 'conflict' : null) : now))
      }),
    [],
  )

  const [rechecked, setRechecked] = useState(0)
  // Gefragt wird auch ohne Netz; nach der Antwort läuft der Abgleich gleich an.
  useEffect(() => {
    const look = () => {
      const asking = askingFirst() === 'server'
      setAttention((now) => (asking ? 'askFirst' : now === 'askFirst' ? null : now))
      if (!asking) setRechecked((n) => n + 1)
    }
    if (askingFirst() === 'server') setAttention('askFirst')
    return onAskFirst(look)
  }, [])

  useEffect(() => onSyncPreferenceChange(() => setEnabled(syncEnabled())), [])
  // Nach «Konto weiter nutzen» wieder anlaufen.
  useEffect(() => {
    const again = () => setRechecked((n) => n + 1)
    window.addEventListener('kydon.deletion.pending', again)
    return () => window.removeEventListener('kydon.deletion.pending', again)
  }, [])

  const active = enabled && mode !== 'demo' && isSupabaseConfigured() && hasStoredSession()

  const run = useCallback(async () => {
    if (running.current) {
      again.current = true
      return
    }
    running.current = true
    let failed = false
    try {
      const { deletedElsewhere } = await import('@/lib/supabase/auth')
      if (await deletedElsewhere()) return
      // Eine abgebrochene Löschung: der Abgleich ruht, bis ein Mensch entschieden hat.
      const { pendingDeletion } = await import('@/lib/supabase/accountDeletion')
      if (await pendingDeletion()) return
      const { syncOnce } = await import('@/lib/supabase/sync')
      // Der Bestand wird erst in der Sperre gelesen (syncOnce), nicht hier.
      const report = await syncOnce(syncTarget)
      lastRun.current = Date.now()
      if (report.reason === 'not_signed_in') setAttention('signedOut')
      else if (report.reason === 'other_account') setAttention('otherAccount')
      else if (report.reason === 'newer_version') setAttention('newerVersion')
      else if (report.reason === 'update_required') setAttention('updateRequired')
      else if (report.reason === 'unreadable') setAttention('unreadable')
      else if (report.reason === 'ask_first') setAttention('askFirst')
      // `ok` ist bei einem Konflikt falsch — der Lauf ist trotzdem durch, und
      // genau dann muss der Hinweis erscheinen.
      else if (report.reason == null) setAttention(report.conflicts.length > 0 ? 'conflict' : null)
      // offline / unknown: still weiterarbeiten, von selbst noch einmal. Ein voller
      // Speicher löst sich nicht von selbst, ein eingefrorenes Fenster auch nicht: das muss jemand wissen.
      else {
        failed = true
        if (report.reason === 'storage_full' || report.reason === 'held') {
          fullSince.current = readSyncState().lastSyncedAt
          setAttention(report.reason === 'held' ? 'held' : 'storageFull')
        }
      }
    } catch {
      /* Ein Fehler im Abgleich darf die App nicht stören. */
      failed = true
    } finally {
      running.current = false
      failures.current = failed ? failures.current + 1 : 0
      if (failed && !again.current && timer.current == null) {
        schedule(Math.min(RETRY_MS * 2 ** (failures.current - 1), RETRY_MAX_MS))
      }
      if (again.current) {
        again.current = false
        schedule(AFTER_CHANGE_MS)
      }
    }
    // `schedule` ist unten definiert und stabil.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncTarget])

  const schedule = useCallback(
    (ms: number) => {
      if (timer.current != null) window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        timer.current = null
        void run()
      }, ms)
    },
    [run],
  )

  // Jede Änderung am Bestand: abgleichen, wenn es eine Weile ruhig war.
  useEffect(() => {
    if (!active) return
    schedule(first.current ? START_DELAY_MS : AFTER_CHANGE_MS)
    first.current = false
  }, [active, store, schedule, rechecked])

  // Netz zurück, oder die App kommt nach einer Weile wieder nach vorn.
  useEffect(() => {
    if (!active) return
    const online = () => schedule(1_000)
    const visible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastRun.current > REVISIT_MS) schedule(1_000)
    }
    window.addEventListener('online', online)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.removeEventListener('online', online)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [active, schedule])

  useEffect(
    () => () => {
      if (timer.current != null) window.clearTimeout(timer.current)
    },
    [],
  )

  // Nach einem Abgleich können zwei Pläne laufen: das entscheidet ein Mensch.
  const plansOpen = (store.athletes.find((a) => a.id === store.activeAthleteId)?.trainingBlocks.filter((b) => b.status === 'active').length ?? 0) > 1
  if (lost && enabled && mode !== 'demo') return 'signedOut'
  return (active ? attention : null) ?? unsent ?? (plansOpen ? 'plans' : null)
}
