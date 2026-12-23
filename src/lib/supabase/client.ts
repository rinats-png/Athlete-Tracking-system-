import type { SupabaseClient } from '@supabase/supabase-js'
import { CURRENT_SCHEMA_VERSION } from '@/lib/store/schema'
import { AUTH_KEY, sessionStorageAdapter } from './session'

/**
 * Zugang zum Supabase-Projekt — optional, nie Voraussetzung.
 *
 * KYDON funktioniert vollständig ohne Konto: alles liegt auf dem Gerät.
 * Ein Konto ist ein Zusatz für die Synchronisierung zwischen Geräten und für
 * den Trainermodus. Deshalb gilt hier eine Regel ohne Ausnahme: **fehlende
 * Zugangsdaten sind kein Fehler.** Ist nichts gesetzt, gibt `getSupabase()`
 * `null` zurück, und die App läuft weiter wie bisher.
 *
 * Im Frontend steht ausschliesslich der publizierbare Schlüssel (§41). Er ist
 * öffentlich und darf es sein — die Absicherung liegt in den RLS-Regeln der
 * Datenbank, nicht in der Geheimhaltung dieses Werts. Ein Service-Role-Key
 * gehört niemals in dieses Verzeichnis.
 *
 * Die Bibliothek wird erst beim ersten Zugriff nachgeladen. Wer offline
 * arbeitet, zahlt sie nicht im Startpaket mit.
 */

/**
 * Mit jeder Anfrage geht die Schemanummer mit: nur daran kann der Server später
 * erkennen, dass eine alte Fassung abgleicht (docs/architecture.md, §5). Sie steht
 * in einem Kopf, den die Bibliothek ohnehin schickt und der überall erlaubt ist;
 * ein eigener könnte an der Freigabe für fremde Herkunft scheitern und den
 * Abgleich blockieren. Sonst steht nichts darin: kein Gerät, keine Person.
 */
export const CLIENT_INFO = { 'X-Client-Info': `kydon-schema/${CURRENT_SCHEMA_VERSION}` }

export interface SupabaseConfig {
  url: string
  publishableKey: string
}

/**
 * Liest die Konfiguration, ohne je zu werfen.
 *
 * Der Zugriff steht in einem `try`, weil `import.meta.env` ausserhalb des
 * Bündelvorgangs — in einer Prüfdatei, in einem Node-Aufruf — gar nicht
 * existiert. Ein fehlendes Projekt darf dort so wenig eine Ausnahme werfen
 * wie im Browser.
 */
export function supabaseConfig(): SupabaseConfig | null {
  // Auf der Prüfseite gibt es kein Projekt (siehe lokalerMessbetrieb): kein Client, kein Zähler, kein Abgleich.
  if (lokalerMessbetrieb()) return null
  let url: unknown
  let key: unknown
  try {
    url = import.meta.env?.VITE_SUPABASE_URL
    key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY
  } catch {
    return null
  }
  if (typeof url !== 'string' || typeof key !== 'string') return null
  if (url.trim() === '' || key.trim() === '') return null
  // Ein offensichtlich falscher Wert soll nicht erst beim Netzwerkaufruf
  // auffallen.
  if (!/^https:\/\/[^\s]+$/.test(url.trim())) return null
  return { url: url.trim(), publishableKey: key.trim() }
}

/**
 * Lokaler Messbetrieb: die Prüfseite (`/profil/pruefmodus`) misst auf dem Gerät.
 *
 * Solange sie offen ist, geht von der App KEINE Anfrage nach außen: kein
 * Konto-Dienst, keine Sitzungsprüfung, kein Abgleich, keine Nutzungszählung.
 * Die Sperre hängt am Pfad der Seite, nicht an einem Schalter, der vergessen
 * werden kann. Alle Zugänge (`getSupabase`, `supabaseConfig` und damit auch
 * die Zählung) laufen über diese Datei und prüfen sie zuerst.
 *
 * Gemessen wird ohnehin ohne Netz (Regel 3); das Netzprotokoll der Prüfung
 * ist in docs/r13/netz-audit-supabase.md beschrieben.
 */
const MESSBETRIEB_PFAD = '/profil/pruefmodus'

export function lokalerMessbetrieb(): boolean {
  try {
    if (typeof window === 'undefined' || !window.location) return false
    const p = window.location.pathname.replace(/\/+$/, '').toLowerCase()
    return p === MESSBETRIEB_PFAD || p.endsWith(MESSBETRIEB_PFAD)
  } catch {
    return false
  }
}

/**
 * Die Sitzungsaktualisierung des Clients ruht auf der Prüfseite.
 * Ohne Client (noch nie geladen) geschieht nichts.
 */
export function sitzungsaktualisierungAn(an: boolean): void {
  if (!client) return
  try {
    if (an) void client.auth.startAutoRefresh()
    else void client.auth.stopAutoRefresh()
  } catch {
    /* Ohne Aktualisierung läuft die Sitzung bis zum Ablauf; kein Fehler für den Menschen. */
  }
}

export function isSupabaseConfigured(): boolean {
  return supabaseConfig() != null
}

/**
 * Status, mit dem der Server eine zu alte App-Fassung abweist (426, «Upgrade Required»).
 * Heute schickt ihn niemand. Die App muss ihn vor der ersten Auslieferung kennen:
 * einer Fassung, die schon auf den Geräten ist, lässt er sich nicht mehr beibringen.
 * Gezählt an der einen Stelle, durch die jede Anfrage geht.
 */
const TOO_OLD = 426
let refusals = 0

/** Wie oft der Server diese Fassung seit dem Laden der Seite abgewiesen hat. */
export const versionRefusals = () => refusals

const watchedFetch: typeof fetch = async (input, init) => {
  const answer = await fetch(input, init)
  if (answer.status !== TOO_OLD) return answer
  refusals += 1
  // Beim Erneuern der Anmeldung hielte der Client die Abweisung für eine ungültige
  // Anmeldung und meldete den Menschen ab. 503 heisst für ihn: später noch einmal.
  return answer.url.includes('/auth/v1/') ? new Response(answer.body, { status: 503, headers: answer.headers }) : answer
}

let client: SupabaseClient | null = null
let pending: Promise<SupabaseClient | null> | null = null

/**
 * Der Client, oder `null`, wenn kein Projekt hinterlegt ist.
 *
 * Auch ein Fehler beim Nachladen führt zu `null` statt zu einer Ausnahme: eine
 * fehlende Synchronisierung darf die laufende Sitzung nicht beenden.
 */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (lokalerMessbetrieb()) return Promise.resolve(null)
  if (client) return Promise.resolve(client)
  const config = supabaseConfig()
  if (!config) return Promise.resolve(null)
  if (pending) return pending

  pending = import('@supabase/supabase-js')
    .then(({ createClient }) => {
      client = createClient(config.url, config.publishableKey, {
        global: { headers: CLIENT_INFO, fetch: watchedFetch },
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          // Der Anmeldezustand gehört in denselben Speicher wie der Bestand:
          // ein Gerät, ein Ort.
          storageKey: AUTH_KEY,
          storage: sessionStorageAdapter,
        },
      })
      return client
    })
    .catch(() => null)
    .finally(() => {
      pending = null
    })
  return pending
}

/** Nur für Tests: den zwischengespeicherten Client vergessen. */
export function resetSupabaseClient(): void {
  client = null
  pending = null
}
