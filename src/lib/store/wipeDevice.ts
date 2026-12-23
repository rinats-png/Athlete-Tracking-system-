import { CLEARING_KEY, clearingOpen, dropPendingBackup, finishClearing, noteClearing, type Clearing } from './backup'
import { LEGACY_PREFIX, STORAGE_PREFIX } from './migrateStorage'
import { ENTERING_KEY, UNSENT_KEY, copiesHere, forgetUnsent, unsentSlot } from './unsent'
import { readSyncOwner } from '@/lib/supabase/syncState'
import { AUTH_KEY, storedUser } from '@/lib/supabase/session'
import { PUSH_LEAVING_KEY, leavePush } from '@/lib/pushDevice'

/**
 * Alles löschen, was diese App auf diesem Gerät abgelegt hat.
 *
 * WOFÜR DAS DA IST: das gewöhnliche Abmelden behält den Bestand — die
 * Messwerte gehören dem Menschen und dem Gerät, nicht der Anmeldung (§32),
 * und wer sich abmeldet und wieder anmeldet, will seine Werte vorfinden. Auf
 * einem GETEILTEN Gerät ist genau das falsch: dem Tablet in der Halle, das
 * durch acht Hände geht, dem Rechner im Vereinsheim. Dort muss das Abmelden
 * die Daten mitnehmen, sonst liest sie der Nächste.
 *
 * Beides ist richtig, je nach Gerät. Deshalb zwei Wege statt einer Vorgabe,
 * und deshalb dieser hier mit einer ausdrücklichen Rückfrage davor.
 *
 * WARUM ÜBER DAS PRÄFIX UND NICHT ÜBER EINE LISTE: die Schlüssel liegen über
 * ein Dutzend Module verstreut — Bestand, Abgleich, Darstellung, Gerätekennung,
 * Ausrüstungsfilter, Erinnerungen. Eine Liste hier wäre am Tag ihrer
 * Entstehung vollständig und beim nächsten neuen Schlüssel wieder nicht. Ein
 * vergessener Eintrag in einer Liste ist unsichtbar; er fällt erst auf, wenn
 * jemand fremde Daten sieht. Alles unter `baseline.` zu räumen ist die
 * Regel, die sich nicht selbst überholt.
 *
 * WAS ES NICHT TUT: den Serverstand anfassen. Wer synchronisiert hat, findet
 * seine Daten nach dem nächsten Anmelden auf einem eigenen Gerät wieder —
 * das ist gewollt. Dieses Gerät zu räumen ist eine Aussage über dieses
 * Gerät, nicht über das Konto.
 */

/** Gemeinsames Präfix aller Schlüssel dieser App — an einer Stelle definiert. */
export { STORAGE_PREFIX } from './migrateStorage'

/** Was gelöscht wurde — für die Rückmeldung an den Nutzer und für die Tests. */
export interface WipeReport {
  keys: string[]
  backupCleared: boolean
}

/**
 * IndexedDB und `localStorage` räumen, so dass ein Abbruch dazwischen nichts
 * liegen lässt: der Vermerk steht zuerst (`backup.ts`), der nächste Start räumt
 * zu Ende. Ist dafür kein Platz, dann eben nach dem Leeren.
 */
async function clearAll(what: Clearing, local: () => void): Promise<void> {
  // Ein noch ausstehender Stand darf das Löschen nicht überleben.
  if (what.except) dropPendingBackup()
  const noted = noteClearing(what)
  local()
  if (!noted) noteClearing(what)
  await finishClearing()
  // Bis die Seite wirklich geht, kommt vielleicht noch eine Antwort vom Server an und wird abgelegt: beim Gehen noch einmal.
  window.addEventListener('pagehide', local, { once: true })
}
const clearSession = (): void => {
  try {
    sessionStorage.clear()
  } catch {
    /* Nicht überall vorhanden. */
  }
}

/** Was über das Räumen hinaus stehen bleibt: Vermerke, was noch zu Ende zu bringen ist. Sie nennen niemanden. */
const NOTES = [CLEARING_KEY, PUSH_LEAVING_KEY]

export async function wipeDevice(): Promise<WipeReport> {
  leavePush()
  const keys: string[] = []
  // Die Zweitschrift in IndexedDB ist der Sinn der Übung: sie überlebt das
  // Leeren des localStorage ausdrücklich. Bliebe sie stehen, käme der
  // Bestand beim nächsten Start zurück — die Räumung wäre eine Geste.
  // Der Schluessel der Gesundheitsschicht geht mit: bliebe er stehen,
  // koennte das naechste Konto auf diesem Geraet ihn benutzen.
  await clearAll({ except: [], keys: true }, () => {
    clearLocal(keys)
    clearSession()
  })
  return { keys, backupCleared: !clearingOpen() }
}

function clearLocal(keys: string[]): void {
  try {
    // Erst sammeln, dann löschen: `localStorage.key(i)` verschiebt sich,
    // sobald man während des Durchlaufs entfernt, und dann bleibt jeder
    // zweite Schlüssel stehen.
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      // Auch Reste des alten Namens, falls der Umzug sie je übersehen hat.
      if (key && !NOTES.includes(key) && (key.startsWith(STORAGE_PREFIX) || key.startsWith(LEGACY_PREFIX))) keys.push(key)
    }
    for (const key of keys) localStorage.removeItem(key)
  } catch {
    /* Ohne Speicherzugriff gibt es nichts zu räumen. */
  }
}

/** Gehört der Bestand auf diesem Gerät einem anderen Konto als diesem? */
const storeOfOther = (user: string) => (readSyncOwner() ?? user) !== user
const copiesOfOthers = (user: string) => copiesHere().filter((c) => c.user !== user)

/** Liegt auf diesem Gerät etwas, das nicht dem angemeldeten Konto gehört? Dann sagen es die Rückfragen. */
export function othersHere(user: string | undefined = storedUser()?.id): boolean {
  return user != null && (storeOfOther(user) || copiesOfOthers(user).length > 0)
}

/** Was die Anmeldung und ihre Stufe betrifft, ohne ein Konto zu nennen. */
const SESSION_KEYS = [AUTH_KEY, 'kydon.account', 'kydon.billing', 'kydon.coachStatus', 'kydon.autoUpgrade']

/**
 * Nach dem Löschen eines Kontos: von diesem Gerät geht, was ihm gehörte.
 *
 * DER FEHLER, DEN DAS BEHEBT: hier lief `wipeDevice()`. Lag auf dem Gerät der
 * Bestand eines anderen Kontos, ging er mit, samt Zweitschrift und allem, was
 * noch nicht abgeglichen war.
 *
 * Ein Eintrag gehört dem Konto, dessen Kennung am Ende seines Schlüssels steht;
 * eine Sicherung dem, für den sie gemacht wurde. Alles Übrige gehört zum
 * Bestand: war es der des gelöschten Kontos, geht es, sonst bleibt es, ausser
 * der Anmeldung und dem, was das gelöschte Konto beim Namen nennt.
 */
export async function wipeAccount(user: string): Promise<void> {
  leavePush(user)
  const keepStore = storeOfOther(user)
  const others = copiesOfOthers(user)
  const mine = copiesHere().filter((c) => c.user === user)
  const goes = (key: string): boolean => {
    const account = /:([\da-f]{8}-[\da-f-]{27})$/i.exec(key)?.[1]
    if (account) return account === user
    if (key === UNSENT_KEY || key === ENTERING_KEY || NOTES.includes(key)) return false
    if (!keepStore || SESSION_KEYS.some((k) => key.startsWith(k))) return true
    // Der Bestand selbst nennt vielleicht das Konto, etwa als Trainer: er bleibt, wie er ist.
    return !key.startsWith(`${STORAGE_PREFIX}data.`) && !key.startsWith(`${STORAGE_PREFIX}sync.`) && (localStorage.getItem(key) ?? '').includes(user)
  }
  const slots = (list: typeof mine) => list.map((c) => unsentSlot(c.at))
  await clearAll({ ...(keepStore ? { only: slots(mine) } : { except: slots(others) }), keys: user }, () => {
    try {
      const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '')
      for (const key of keys) if ((key.startsWith(STORAGE_PREFIX) || key.startsWith(LEGACY_PREFIX)) && goes(key)) localStorage.removeItem(key)
    } catch {
      /* Ohne Speicherzugriff gibt es nichts zu räumen. */
    }
    forgetUnsent((c) => c.user !== user)
    // Angefangenes in diesem Reiter gehört zum Bestand.
    if (!keepStore) clearSession()
  })
}
