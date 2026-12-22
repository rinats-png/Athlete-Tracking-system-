import { Component, useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useRouteError } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'

/**
 * Fehleransicht der Bildschirme (R12.0).
 *
 * DER ANLASS: ohne eigene Fehleransicht zeigt React Router bei jedem Fehler
 * seine Entwicklerseite («Unexpected Application Error!») — englisch, mit
 * Stapelverfolgung, ohne Weg zurück. Ausgelöst wurde das in der
 * Breitenprüfung durch ein abgebrochenes Nachladen eines Teilpakets. Draußen
 * passiert dasselbe, wenn nach einer neuen Fassung ein altes Teilpaket nicht
 * mehr auf dem Server liegt oder die Verbindung beim ersten Aufruf eines
 * Bildschirms abreißt.
 *
 * WAS PASSIERT:
 *   - Teilpaket nicht ladbar, mit Netz: einmal von selbst neu laden. Der
 *     Bildschirmwechsel hat den Arbeitsstand des alten Bildschirms ohnehin
 *     verworfen (dieselbe Überlegung wie in lib/pwaUpdate.ts); gespeicherte
 *     Daten liegen im Bestand und bleiben. Eine Sperre in der Sitzung
 *     verhindert eine Schleife, wenn das Neuladen nicht hilft.
 *   - Teilpaket nicht ladbar, ohne Netz: sagen, dass dieser Bereich auf dem
 *     Gerät noch nicht vorliegt. Messen funktioniert weiter (die
 *     Testdurchführung ist fest eingebunden, siehe App.tsx).
 *   - Jeder andere Fehler: sagen, dass gespeicherte Daten erhalten bleiben,
 *     und Neu laden oder Startseite anbieten.
 *
 * Die Texte stehen im Grundwörterbuch, nicht im Zusatzteil: der Zusatzteil
 * kommt mit dem ersten nachgeladenen Bildschirm — und genau der ist hier
 * womöglich gescheitert.
 */

/** Meldungen der Browser, wenn ein nachgeladenes Modul nicht ankommt. */
const CHUNK_FEHLER = [
  'Failed to fetch dynamically imported module', // Chromium
  'error loading dynamically imported module', // Firefox
  'Importing a module script failed', // Safari
  'Unable to preload CSS', // Vite, Stilblatt eines Teilpakets
]

export function isChunkLoadError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '')
  return CHUNK_FEHLER.some((m) => text.includes(m))
}

const SPERRE = 'kydon.chunkReload.v1'
/** Nach so vielen Millisekunden darf derselbe Fehler wieder neu laden. */
const SPERRFRIST_MS = 30_000

function darfNeuLaden(now: number): boolean {
  try {
    const zuletzt = Number(sessionStorage.getItem(SPERRE) ?? 0)
    if (now - zuletzt < SPERRFRIST_MS) return false
    sessionStorage.setItem(SPERRE, String(now))
    return true
  } catch {
    // Ohne Sitzungsspeicher keine Schleifensperre — dann lieber nicht von selbst laden.
    return false
  }
}

export function RouteError() {
  return <Fehleransicht error={useRouteError()} />
}

/**
 * Dieselbe Ansicht für die Schirme VOR dem Router (Anmeldung, Zurücksetzen,
 * Vorspann, Einstieg): ohne sie bliebe die Seite weiss, wenn ihr Teilpaket
 * nicht ankommt.
 */
export class ChunkBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown }
  static getDerivedStateFromError(error: unknown) {
    return { error }
  }
  render() {
    return this.state.error ? <Fehleransicht error={this.state.error} ohneRouter /> : this.props.children
  }
}

function Fehleransicht({ error, ohneRouter }: { error: unknown; ohneRouter?: boolean }) {
  const { t } = useTranslation()
  const chunk = isChunkLoadError(error)
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false

  useEffect(() => {
    if (chunk && !offline && darfNeuLaden(Date.now())) window.location.reload()
  }, [chunk, offline])

  const body = chunk ? (offline ? t('app.routeError.offline') : t('app.routeError.chunk')) : t('app.routeError.generic')

  return (
    <div data-testid="route-error" role="alert" className="py-6">
      <EmptyState
        title={t('app.routeError.title')}
        body={body}
        action={
          <Button variant="primary" onClick={() => window.location.reload()}>
            {t('app.routeError.reload')}
          </Button>
        }
        secondary={
          ohneRouter ? undefined : (
            <Link to="/" className="inline-flex min-h-11 items-center text-[14px] text-ink-secondary underline underline-offset-2 hover:text-ink">
              {t('app.routeError.home')}
            </Link>
          )
        }
      />
    </div>
  )
}
