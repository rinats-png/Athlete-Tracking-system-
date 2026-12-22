import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { CalendarCheck, ClipboardList, Dumbbell, Plus, Target, Timer } from 'lucide-react'
import { useAppData } from '@/lib/store/AppDataProvider'
import { planEnabled } from '@/domain/planMode'
import { openQuickTimer } from '@/lib/quickTimer'
import { cn } from '@/lib/utils'

/**
 * Der Action Orb — die eine Schnellaktion, überall erreichbar.
 *
 * Beim Antippen fächern die Aktionen nach unten auf und ziehen sich beim
 * Schliessen in den Orb zurück. Die Bewegung ist die Aussage: die Aktionen
 * KOMMEN aus diesem Knopf, sie erscheinen nicht daneben.
 *
 * Bewusst fünf Einträge und keine acht. Ein Fächer, den man lesen muss,
 * ist kein Schnellzugriff mehr — und alles, was hier fehlt, steht ohnehin
 * einen Tipp weiter. Oben, wie in jeder Trainings-App: «Training starten»
 * und der Timer, der auf jedem Bildschirm läuft (27. Oktober 2026). «Aus
 * Tabelle übernehmen» steht dafür im Profil.
 *
 * PLATZ: Der Knopf überdeckt nie Inhalt. Er sitzt auf jeder Breite in der
 * Kopfzeile (17B: die Leiste unten trägt nur die Bereiche) und bleibt dort
 * leise — die Haupttaste einer Seite steht in der Seite. Der Fächer öffnet
 * sich nach unten und liegt nur offen über dem Inhalt.
 *
 * ZUR BEDIENBARKEIT: der Fächer ist ein Menü mit echtem Fokus, schliesst
 * auf Escape und bei einem Klick daneben, und jede Aktion ist ein Knopf mit
 * sichtbarer Beschriftung — nicht nur ein Symbol. Ein Symbolfächer ohne
 * Text ist für den, der ihn zum ersten Mal sieht, ein Rätsel.
 */
export function ActionOrb() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    // R7 (Tastaturprüfung): der Fächer steht im DOM vor dem Knopf; ohne
    // Fokuswechsel liefe Tab an den Aktionen vorbei. Beim Öffnen geht der
    // Fokus auf die Aktion am Knopf, Escape bringt ihn zum Knopf zurück.
    const items = root.current?.querySelectorAll<HTMLButtonElement>(':scope > ul button')
    if (items?.length) items[0].focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggle.current?.focus()
      }
    }
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  const { role } = useAppData()
  // Trainer: der Testtag stand vorher als eigene Position in der Leiste;
  // seit dem Fünf-Positionen-Dock ist er hier direkt erreichbar.
  const actions = [
    ...(planEnabled() ? [{ key: 'training', icon: Dumbbell, to: '/plan/start' }] : []),
    { key: 'timer', icon: Timer, to: null },
    ...(role === 'coach' ? [{ key: 'testday', icon: CalendarCheck, to: '/trainer/testtag' }] : []),
    { key: 'test', icon: ClipboardList, to: '/diagnostik' },
    { key: 'result', icon: Target, to: '/tests' },
    { key: 'session', icon: Plus, to: '/diagnostik/neu' },
  ] as const satisfies readonly { key: string; icon: typeof Plus; to: string | null }[]


  return (
    <div
      ref={root}
      // Ein schwebender Knopf im Ausdruck ist ein Fleck auf dem Papier.
      className="no-print relative shrink-0"
    >
      <ul
        id={menuId}
        hidden={!open}
        // Offen liegt der Fächer über dem Inhalt: das ist gewollt und
        // dauert nur, bis man wählt, daneben tippt oder Escape drückt.
        className="absolute top-full right-0 mt-2 flex w-max max-w-[calc(100vw-5rem)] flex-col items-end gap-2"
      >
        {actions.map((action, i) => (
          <li
            key={action.key}
            style={{
              // Gestaffelt, vom Knopf weg: der Fächer öffnet sich aus dem
              // Orb heraus, statt als Block zu erscheinen.
              animation: `rise var(--motion-base) var(--ease-out) backwards`,
              animationDelay: `${i * 45}ms`,
            }}
          >
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                if (action.to) navigate(action.to)
                else openQuickTimer()
              }}
              data-testid={`orb-${action.key}`}
              className={cn(
                'flex min-h-11 items-center gap-2.5 rounded-pill border border-line px-4 py-2',
                'bg-glass-strong text-[14px] shadow-elev-2 backdrop-blur-xl',
                'transition-transform duration-[var(--motion-fast)] active:scale-[0.97]',
              )}
            >
              <action.icon size={16} className="text-accent-text" aria-hidden />
              {t(`actionOrb.${action.key}`)}
            </button>
          </li>
        ))}
      </ul>

      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? t('actionOrb.close') : t('actionOrb.open')}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex size-[44px] shrink-0 items-center justify-center rounded-pill text-ink-secondary hover:text-ink',
          'transition-transform duration-[var(--motion-base)] ease-[var(--ease-out)]',
          'active:scale-95',
          open && 'rotate-45',
        )}
      >
        <Plus size={23} strokeWidth={2} aria-hidden />
      </button>
    </div>
  )
}
