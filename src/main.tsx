// ZUERST, vor allem anderen: der Umzug der Speicherschlüssel. Das Modul hat
// keine Importe und läuft damit fertig, bevor `./i18n` seinen Sprachschlüssel
// liest. Die Position ist Teil der Korrektheit — siehe die Datei selbst.
import './lib/store/migrateStorage'
// Danach, vor dem ersten Schema: zod ohne Codeerzeugung (CSP ohne 'unsafe-eval').
import './lib/zodOhneEval'
import { initWhatsNew } from './features/whatsNew/whatsNewState'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyAnimations } from '@/lib/animations'
// Schriften lokal gebündelt statt von Google Fonts geladen.
// Eine PWA, die in der Halle offline laufen soll, darf ihre Typografie nicht
// von einem fremden Server holen — und ein externer Aufruf beim Start ist
// zugleich ein vermeidbarer Datenabfluss. Eingebunden sind nur die
// tatsächlich benutzten Schnitte im Latin-Subset.
import './styles/fonts.css'
import './styles/theme.css'
// Trainingsbühnen (R6): Material und Formen von Ring, Übungskarte, Vorschau.
import './styles/training.css'
// Druck immer hell, unabhängig vom App-Modus — zuletzt, damit die
// Druckpalette die Dunkel-Scopes überschreibt (docs/redesign.md R6 Punkt 8).
import './styles/print.css'
import { i18nReady } from './i18n'
import { ladeDemo } from './data/demo'
import { ladeCoachStart } from './features/coach/coachStart'
import { readMode } from './lib/store/AppDataProvider'
import { holdReserve } from './lib/supabase/session'
import { setupPwaUpdates } from './lib/pwaUpdate'
import { installErrorCapture } from './lib/errorCapture'
import { ThemeProvider } from './lib/theme'
import { finishClearing } from './lib/store/backup'
import { finishLeaving } from './lib/pushDevice'
import { finishDeletion } from './lib/supabase/finishDeletion'
import App from './App'

// Erststart erkennen, bevor irgendetwas Bestand anlegt: wer neu ist, sieht keine «Neuerungen».
initWhatsNew()
// Ging das Fenster zu, während das Gerät geleert wurde: zu Ende räumen (lib/store/backup.ts).
void finishClearing()
// Dasselbe für Push, das mit dem Abmelden endet: auch wenn jetzt nur die Anmeldung zu sehen ist.
void finishLeaving()
// Und für eine Kontolöschung: vor dem Rendern, sonst zeigte die App noch den alten Bestand.
const deleted = finishDeletion().catch(() => {})
// Platz für die nächste Anmeldung, bevor der Bestand ihn belegt.
holdReserve()
// Muss vor dem Rendern laufen: die Registrierung soll nicht auf React warten.
setupPwaUpdates()
// Eigene Fehlererfassung — schickt nur mit Einwilligung (lib/errorCapture.ts).
installErrorCapture()

// Die Startsprache muss stehen, bevor gerendert wird — sonst sähe ein
// englischer Start für einen Moment deutschen Text. Deutsch ist bereits da,
// die Zusage löst dann sofort auf.
// Im Demo-Modus gehört der Beispielsatz zum ersten Bild; kommt er nicht rechtzeitig, wartet App.tsx auf ihn.
// Hängt die Anfrage, bleibt die Seite trotzdem nicht leer.
const beispiel = readMode() === 'demo' ? Promise.race([ladeDemo().catch(() => null), new Promise((r) => setTimeout(r, 4000))]) : null

let trainer = false
try {
  // Nur ein Hinweis, was zuerst gebraucht wird; die Rolle selbst liest der Bestand.
  trainer = location.pathname === '/' && !!localStorage.getItem('kydon.data.v1')?.includes('"role":"coach"')
} catch {
  /* Speicher gesperrt: dann ohne Vorgriff. */
}

void Promise.all([i18nReady, deleted, beispiel, trainer ? ladeCoachStart() : null]).then(() => {
  applyAnimations()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </StrictMode>,
  )
})

// Ein Testbild, das ohne Netz nicht kommt, zeigt statt des Fehlerzeichens die
// ruhige Fläche darunter (durchsichtiger Punkt). Die Bilder sind Schmuck und
// gehören nicht ins Startpaket.
document.addEventListener(
  'error',
  (event) => {
    const img = event.target
    if (!(img instanceof HTMLImageElement) || !/\/(testbilder|uebungen|motive)\//.test(img.src)) return
    img.removeAttribute('srcset')
    img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
  },
  true,
)
