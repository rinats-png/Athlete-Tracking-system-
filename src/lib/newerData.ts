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
function readSnapshot(onSlow: () => void): Promise<unknown> {
  return new Promise((resolve) => {
    // Ohne Aufgeben: solange die Zweitschrift ungelesen ist, darf nichts sie
    // überschreiben und keine Ersteinrichtung erscheinen. Nach 3 s nur ein Hinweis.
    const give = (value: unknown) => {
      clearTimeout(timer)
      resolve(value)
    }
    const timer = setTimeout(onSlow, 3000)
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
  const snapshot = await readSnapshot(showLoading)
  return newer(snapshot, current, () => JSON.stringify(snapshot))
}

const TEXT: Record<string, [string, string, string, string, string]> = {
  de: ['Auf diesem Gerät liegt ein neuerer Datenbestand. Bitte die App aktualisieren. Deine Daten sind unverändert.', 'Neu laden', 'Rohdaten sichern', 'Daten werden geladen …', 'Bleibt die Meldung, schliesse alle KYDON-Fenster und öffne KYDON neu.'],
  en: ['This device holds newer data. Please update the app. Your data is unchanged.', 'Reload', 'Save raw data', 'Loading your data …', 'If this message stays, close all KYDON windows and open KYDON again.'],
  fr: ['Cet appareil contient des données plus récentes. Veuillez mettre l’application à jour. Vos données sont intactes.', 'Recharger', 'Enregistrer les données brutes', 'Chargement des données …', 'Si le message reste, fermez toutes les fenêtres KYDON puis rouvrez KYDON.'],
  es: ['Este dispositivo tiene datos más recientes. Actualiza la aplicación. Tus datos no han cambiado.', 'Volver a cargar', 'Guardar los datos sin procesar', 'Cargando los datos …', 'Si el mensaje sigue, cierra todas las ventanas de KYDON y vuelve a abrirlo.'],
  sv: ['Den här enheten har nyare data. Uppdatera appen. Dina data är oförändrade.', 'Ladda om', 'Spara rådata', 'Data laddas …', 'Om meddelandet finns kvar, stäng alla KYDON-fönster och öppna KYDON igen.'],
  da: ['Denne enhed har nyere data. Opdater appen. Dine data er uændrede.', 'Indlæs igen', 'Gem rådata', 'Data indlæses …', 'Hvis beskeden bliver, så luk alle KYDON-vinduer og åbn KYDON igen.'],
  nb: ['Denne enheten har nyere data. Oppdater appen. Dataene dine er uendret.', 'Last inn på nytt', 'Lagre rådata', 'Data lastes inn …', 'Hvis meldingen blir stående, lukk alle KYDON-vinduer og åpne KYDON på nytt.'],
  nl: ['Op dit apparaat staan nieuwere gegevens. Werk de app bij. Je gegevens zijn ongewijzigd.', 'Opnieuw laden', 'Ruwe gegevens opslaan', 'Gegevens worden geladen …', 'Blijft de melding staan, sluit dan alle KYDON-vensters en open KYDON opnieuw.'],
}

function language(locale: string | null): string {
  let chosen = locale
  try {
    chosen ??= localStorage.getItem('kydon.locale')
  } catch {
    /* Ohne Speicher zählt die Sprache des Browsers. */
  }
  const short = (chosen ?? navigator.language ?? 'de').slice(0, 2).toLowerCase()
  return short === 'no' || short === 'nn' ? 'nb' : short in TEXT ? short : 'en'
}

function page(locale: string | null, testId: string) {
  const lang = language(locale)
  document.documentElement.lang = lang
  document.documentElement.style.colorScheme = 'light dark'

  const main = document.createElement('main')
  main.dataset.testid = testId
  Object.assign(main.style, { maxWidth: '28rem', margin: '0 auto', padding: '4rem 1.25rem', font: '16px/1.5 system-ui, sans-serif', color: 'CanvasText' })
  document.getElementById('root')!.replaceChildren(main)
  return { main, texts: TEXT[lang] }
}

const paragraph = (role: string, content: string) => {
  const text = document.createElement('p')
  text.setAttribute('role', role)
  text.textContent = content
  return text
}

function showLoading(): void {
  const { main, texts } = page(null, 'newer-data-loading')
  main.append(paragraph('status', texts[3]))
}

const TRIED = 'kydon.reloadTried'

/**
 * Die neue Fassung holen: ein wartender Service Worker übernimmt erst auf Bitte,
 * ein blosses Neuladen zeigte für immer die alte. Ausgelöst nur durch den Knopf,
 * deshalb keine Schleife.
 */
async function fetchNewVersion(): Promise<void> {
  try {
    sessionStorage.setItem(TRIED, '1')
  } catch {
    /* Dann fehlt nur der Zusatzsatz. */
  }
  try {
    const container = navigator.serviceWorker
    const registration = await container?.getRegistration()
    if (registration) {
      await registration.update().catch(() => {})
      const installing = registration.installing
      if (installing) {
        await new Promise<void>((done) => {
          installing.addEventListener('statechange', () => {
            if (installing.state !== 'installing') done()
          })
          setTimeout(done, 30_000)
        })
      }
      if (registration.waiting) {
        container.addEventListener('controllerchange', () => location.reload(), { once: true })
        registration.waiting.postMessage({ type: 'SKIP_WAITING' })
        // Übernimmt sie nicht, wenigstens neu laden.
        setTimeout(() => location.reload(), 5000)
        return
      }
    }
  } catch {
    /* Ohne Service Worker oder Netz bleibt das Neuladen. */
  }
  location.reload()
}

export function showNewerData({ raw, locale }: Found): void {
  const { main, texts } = page(locale, 'newer-data')
  const [message, reload, save, , closeAll] = texts
  const button = (label: string, action: () => void) => {
    const element = document.createElement('button')
    element.type = 'button'
    element.textContent = label
    Object.assign(element.style, { display: 'block', width: '100%', minHeight: '48px', marginTop: '12px', font: 'inherit' })
    element.addEventListener('click', action)
    return element
  }
  main.append(
    paragraph('alert', message),
    button(reload, () => void fetchNewVersion()),
    button(save, () => {
      const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'kydon-rohdaten.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    }),
  )
  try {
    if (sessionStorage.getItem(TRIED)) main.append(paragraph('status', closeAll))
  } catch {
    /* siehe oben */
  }
}
