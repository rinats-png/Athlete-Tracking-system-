import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * In einem anderen Fenster läuft schon eine neuere Fassung und hat den Bestand
 * angehoben. Dieses Fenster darf nicht mehr schreiben (`isWriteLocked`), seine
 * Bildschirme wissen davon aber nichts: «Speichern» wechselte bisher weiter,
 * der Wechsel lud neu, und die getippte Messung war weg.
 *
 * Deshalb löst hier kein Knopf mehr etwas aus. Die Eingabe bleibt stehen und
 * lesbar, der Hinweis sagt, dass sie nicht gespeichert ist. Wege aus dem
 * Bildschirm (Links, Navigation) bleiben offen.
 *
 * Im Startpaket: ein nachgeladenes Teilpaket der alten Fassung gibt es
 * womöglich nicht mehr.
 */
const OPEN = '[data-outdated-window], nav, a[href]'

export function OutdatedWindow() {
  const { t } = useTranslation()
  const { overtaken, isOvertaken } = useAppData()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const stop = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null
      if (!target || target.closest(OPEN)) return
      if (event.type === 'click' && !target.closest('button, [role="button"], input[type="submit"]')) return
      if (!isOvertaken()) return
      event.preventDefault()
      event.stopImmediatePropagation()
      // Ein offenes Dialogfenster verdeckt den Hinweis; es geht zu, ohne dass sein Knopf wirkt.
      target.closest('dialog')?.close()
      box.current?.focus()
    }
    window.addEventListener('click', stop, true)
    window.addEventListener('submit', stop, true)
    return () => {
      window.removeEventListener('click', stop, true)
      window.removeEventListener('submit', stop, true)
    }
  }, [isOvertaken])

  if (!overtaken) return null
  return (
    <div
      ref={box}
      tabIndex={-1}
      role="alert"
      data-outdated-window
      data-testid="outdated-window"
      className="sticky top-0 z-[100] border-b-2 border-critical bg-plane px-5 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] text-[14px] text-ink outline-none"
    >
      <p className="mx-auto max-w-6xl">{t('storage.overtaken')}</p>
      <Button className="mt-2" variant="primary" size="sm" onClick={() => window.location.reload()}>
        {t('app.routeError.reload')}
      </Button>
    </div>
  )
}
