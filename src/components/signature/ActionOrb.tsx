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
 * Beim Antippen fächern die Aktionen nach oben auf und ziehen sich beim
 * Schliessen in den Orb zurück. Die Bewegung ist die Aussage: die Aktionen
 * KOMMEN aus diesem Knopf, sie erscheinen nicht daneben.
 *
 * Bewusst fünf Einträge und keine acht. Ein Fächer, den man lesen muss,
 * ist kein Schnellzugriff mehr — und alles, was hier fehlt, steht ohnehin
 * einen Tipp weiter. Oben, wie in jeder Trainings-App: «Training starten»
 * und der Timer, der auf jedem Bildschirm läuft (27. Oktober 2026). «Aus
 * Tabelle übernehmen» steht dafür im Profil.
 *
 * PLATZ: Der Knopf überdeckt nie Inhalt. Als schwebender Knopf über dem
 * Inhalt lag er über den Treffern der Listen (Suche) und verdeckte dort den
 * rechten «Start»-Knopf. Jetzt sitzt er dort, wo ohnehin kein Inhalt ist:
 *
 *   dock    auf dem Telefon in der Navigationsleiste unten rechts; das Dock
 *           daneben ist um seine Breite schmaler (`BottomNav`). Der Fächer
 *           öffnet sich nach oben und liegt nur offen über dem Inhalt.
 *   header  ab lg in der Kopfzeile; der Fächer öffnet sich nach unten.
 *
 * ZUR BEDIENBARKEIT: der Fächer ist ein Menü mit echtem Fokus, schliesst
 * auf Escape und bei einem Klick daneben, und jede Aktion ist ein Knopf mit
 * sichtbarer Beschriftung — nicht nur ein Symbol. Ein Symbolfächer ohne
 * Text ist für den, der ihn zum ersten Mal sieht, ein Rätsel.
 */
export function ActionOrb({ placement = 'dock' }: { placement?: 'dock' | 'header' }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const header = placement === 'header'

  useEffect(() => {
    if (!open) return
    // R7 (Tastaturprüfung): der Fächer steht im DOM vor dem Knopf; ohne
    // Fokuswechsel liefe Tab an den Aktionen vorbei. Beim Öffnen geht der
    // Fokus auf die Aktion am Knopf, Escape bringt ihn zum Knopf zurück.
    const items = root.current?.querySelectorAll<HTMLButtonElement>(':scope > ul button')
    if (items?.length) items[header ? 0 : items.length - 1].focus()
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
  }, [open, header])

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
      data-placement={placement}
      className={cn(
        // Ein schwebender Knopf im Ausdruck ist ein Fleck auf dem Papier.
        'no-print',
        header
          ? // Kopfzeile: nur ab lg, dort trägt sie die Navigation.
            'relative hidden lg:block'
          : // Dock: mittlere der fünf Positionen (BottomNav); der Fächer öffnet nach oben.
            'relative flex flex-col items-center lg:hidden',
      )}
    >
      <ul
        id={menuId}
        hidden={!open}
        className={cn(
          'flex flex-col items-end gap-2',
          // Offen liegt der Fächer über dem Inhalt: das ist gewollt und
          // dauert nur, bis man wählt, daneben tippt oder Escape drückt.
          header ? 'absolute top-full right-0 mt-2 w-max' : 'absolute bottom-full left-1/2 mb-4 w-max -translate-x-1/2 items-center',
        )}
      >
        {actions.map((action, i) => (
          <li
            key={action.key}
            style={{
              // Gestaffelt, vom Knopf weg: der Fächer öffnet sich aus dem
              // Orb heraus, statt als Block zu erscheinen.
              animation: `rise var(--motion-base) var(--ease-out) backwards`,
              animationDelay: `${(header ? i : actions.length - 1 - i) * 45}ms`,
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
        style={{ background: 'var(--k-action)', color: 'var(--k-action-ink)' }}
        className={cn(
          'flex items-center justify-center rounded-pill shadow-[inset_0_1px_0_var(--glass-edge),var(--elev-2)]',
          header ? 'size-11' : 'size-[54px]',
          'transition-transform duration-[var(--motion-base)] ease-[var(--ease-out)]',
          'active:scale-95',
          open && 'rotate-45',
        )}
      >
        <Plus size={header ? 22 : 24} strokeWidth={2.2} aria-hidden />
      </button>
    </div>
  )
}
