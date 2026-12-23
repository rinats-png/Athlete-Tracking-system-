/**
 * Schutz vor einem Bestand aus einer neueren Fassung der App, etwa nach einer
 * Rückkehr zu einer älteren Auslieferung. Läuft VOR allem anderen und schreibt
 * nichts: weder localStorage noch IndexedDB, keine Ersteinrichtung, kein
 * Abgleich. Ohne Importe, damit nichts davor anläuft.
 */

const DATA_KEY = 'kydon.data.v1'
/** Gesetzt, wenn nur die Zweitschrift den neuesten Stand hält (volle Quote). */
const BACKUP_NEWER_KEY = 'kydon.data.backupNewer'
const DB_NAME = 'kydon'
const STORE = 'snapshots'

type Found = { raw: string; locale: string | null }

interface Snapshot {
  version?: unknown
  activeAthleteId?: unknown
  athletes?: { id?: unknown; profile?: { locale?: unknown } }[]
  profile?: { locale?: unknown }
}

function newer(data: unknown, current: number, raw: () => string): Found | null {
  const snapshot = data as Snapshot | null
  if (!snapshot || typeof snapshot.version !== 'number' || !(snapshot.version > current)) return null
  const athlete = snapshot.athletes?.find((a) => a.id === snapshot.activeAthleteId) ?? snapshot.athletes?.[0]
  const locale = athlete?.profile?.locale ?? snapshot.profile?.locale
  return { raw: raw(), locale: typeof locale === 'string' ? locale : null }
}

/** Die Zweitschrift lesen, ohne eine Datenbank anzulegen oder zu ändern. */
function readSnapshot(): Promise<unknown> {
  return new Promise((resolve) => {
    // Hängt die Datenbank, startet die App trotzdem.
    const give = (value: unknown) => {
      clearTimeout(timer)
      resolve(value)
    }
    const timer = setTimeout(() => resolve(null), 3000)
    try {
      const open = indexedDB.open(DB_NAME)
      // Es gab keine Datenbank: das Anlegen abbrechen.
      open.onupgradeneeded = () => open.transaction?.abort()
      open.onerror = (event) => {
        event.preventDefault()
        give(null)
      }
      open.onsuccess = () => {
        const db = open.result
        try {
          if (!db.objectStoreNames.contains(STORE)) return give(null)
          const get = db.transaction(STORE, 'readonly').objectStore(STORE).get('current')
          get.onsuccess = () => give((get.result as { data?: unknown } | undefined)?.data ?? null)
          get.onerror = () => give(null)
        } catch {
          give(null)
        } finally {
          db.close()
        }
      }
    } catch {
      give(null)
    }
  })
}

export async function findNewerData(current: number): Promise<Found | null> {
  let raw: string | null = null
  let backupLeads = false
  try {
    raw = localStorage.getItem(DATA_KEY)
    backupLeads = localStorage.getItem(BACKUP_NEWER_KEY) != null
  } catch {
    return null
  }
  let readable: unknown = null
  try {
    readable = raw ? JSON.parse(raw) : null
  } catch {
    readable = null
  }
  const found = newer(readable, current, () => raw!)
  if (found) return found
  // Liegt ein lesbarer Bestand vor, führt er; die Zweitschrift zählt nur sonst.
  if (readable != null && !backupLeads) return null
  const snapshot = await readSnapshot()
  return newer(snapshot, current, () => JSON.stringify(snapshot))
}

const TEXT: Record<string, [string, string, string]> = {
  de: ['Auf diesem Gerät liegt ein neuerer Datenbestand. Bitte die App aktualisieren. Deine Daten sind unverändert.', 'Neu laden', 'Rohdaten sichern'],
  en: ['This device holds newer data. Please update the app. Your data is unchanged.', 'Reload', 'Save raw data'],
  fr: ['Cet appareil contient des données plus récentes. Veuillez mettre l’application à jour. Vos données sont intactes.', 'Recharger', 'Enregistrer les données brutes'],
  es: ['Este dispositivo tiene datos más recientes. Actualiza la aplicación. Tus datos no han cambiado.', 'Volver a cargar', 'Guardar los datos sin procesar'],
  sv: ['Den här enheten har nyare data. Uppdatera appen. Dina data är oförändrade.', 'Ladda om', 'Spara rådata'],
  da: ['Denne enhed har nyere data. Opdater appen. Dine data er uændrede.', 'Indlæs igen', 'Gem rådata'],
  nb: ['Denne enheten har nyere data. Oppdater appen. Dataene dine er uendret.', 'Last inn på nytt', 'Lagre rådata'],
  nl: ['Op dit apparaat staan nieuwere gegevens. Werk de app bij. Je gegevens zijn ongewijzigd.', 'Opnieuw laden', 'Ruwe gegevens opslaan'],
}

export function showNewerData({ raw, locale }: Found): void {
  let chosen = locale
  try {
    chosen ??= localStorage.getItem('kydon.locale')
  } catch {
    /* Ohne Speicher zählt die Sprache des Browsers. */
  }
  const short = (chosen ?? navigator.language ?? 'de').slice(0, 2).toLowerCase()
  const lang = short === 'no' || short === 'nn' ? 'nb' : short in TEXT ? short : 'en'
  const [message, reload, save] = TEXT[lang]
  document.documentElement.lang = lang
  document.documentElement.style.colorScheme = 'light dark'

  const main = document.createElement('main')
  main.dataset.testid = 'newer-data'
  Object.assign(main.style, { maxWidth: '28rem', margin: '0 auto', padding: '4rem 1.25rem', font: '16px/1.5 system-ui, sans-serif', color: 'CanvasText' })
  const text = document.createElement('p')
  text.setAttribute('role', 'alert')
  text.textContent = message
  const button = (label: string, action: () => void) => {
    const element = document.createElement('button')
    element.type = 'button'
    element.textContent = label
    Object.assign(element.style, { display: 'block', width: '100%', minHeight: '48px', marginTop: '12px', font: 'inherit' })
    element.addEventListener('click', action)
    return element
  }
  main.append(
    text,
    button(reload, () => location.reload()),
    button(save, () => {
      const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'kydon-rohdaten.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    }),
  )
  document.getElementById('root')!.replaceChildren(main)
}
