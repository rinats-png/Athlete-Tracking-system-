import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ClipboardList, Dumbbell, Plus, Target, Timer, X } from 'lucide-react'
import { planEnabled } from '@/domain/planMode'
import { openQuickTimer } from '@/lib/quickTimer'

/** Vorhandene Schnellaktionen in der Kopfzeile, unterhalb der Hauptnavigation. */
export function ActionOrb({ hasActiveWorkout = false }: { hasActiveWorkout?: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  const actions = [
    ...(planEnabled() && !hasActiveWorkout ? [{ key: 'training', icon: Dumbbell, to: '/plan/start' }] : []),
    { key: 'timer', icon: Timer, to: null },
    { key: 'test', icon: ClipboardList, to: '/diagnostik' },
    { key: 'result', icon: Target, to: '/tests' },
    { key: 'session', icon: Plus, to: '/diagnostik/neu' },
  ] as const

  return (
    <div ref={root} className="relative no-print" data-placement="header">
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? t('actionOrb.close') : t('actionOrb.open')}
        onClick={() => setOpen((value) => !value)}
        className="kydon-button size-11 border border-line-strong hover:bg-surface-raised"
      >
        {open ? <X size={20} aria-hidden /> : <Plus size={20} aria-hidden />}
      </button>
      {open && (
        <ul id={menuId} className="kydon-menu absolute top-full right-0 mt-2 w-max max-w-[75vw]">
          {actions.map(({ key, icon: Icon, to }) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  toggle.current?.focus()
                  if (to) navigate(to)
                  else openQuickTimer()
                }}
                data-testid={`orb-${key}`}
                className="kydon-button w-full justify-start gap-2.5 px-3 text-left hover:bg-accent-quiet"
              >
                <Icon size={17} className="shrink-0 text-accent-text" aria-hidden />
                {t(`actionOrb.${key}`)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
