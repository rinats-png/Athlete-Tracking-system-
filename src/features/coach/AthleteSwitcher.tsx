import { PersonName } from './PersonName'
import { useAthleteNames } from './useAthleteNames'
import { RosterFilter } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { useBoth } from '@/features/auth/useBoth'
import { isOwnProfile } from '@/domain/athleteName'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, LayoutList, Plus, Users } from 'lucide-react'
import { useAppData } from '@/lib/store/AppDataProvider'
import { cn } from '@/lib/utils'

/**
 * Athletenwechsel in der Kopfzeile.
 *
 * Sichtbar nur im Trainermodus. Im Einzelmodus wäre eine Auswahl mit genau
 * einem Eintrag ein Bedienelement ohne Funktion — und ein Trainerwerkzeug im
 * Weg eines Athleten, der nur seine eigenen Werte führt.
 *
 * Wer gerade betrachtet wird, muss dauerhaft sichtbar sein: eine Messung, die
 * beim falschen Kunden landet, ist im Nachhinein kaum zu erkennen.
 */
const initials = (name: string) => name.split(/\s+/).filter((w) => /^\p{L}/u.test(w)).slice(0, 2).map((w) => [...w][0]).join('').toLocaleUpperCase()

export function AthleteSwitcher() {
  const { t } = useTranslation()
  const { role, athletes, activeAthleteId, switchAthlete, addAthlete } = useAppData()
  const [open, setOpen] = useState(false)
  const nameOf = useAthleteNames()
  const both = useBoth()
  // «Beides»: das eigene Profil gehört in den Athletenbereich, nicht in die Auswahl.
  const visible = useMemo(() => athletes.filter((a) => !a.archived && !(both && isOwnProfile(a))), [athletes, both])
  const filter = useRosterFilter(visible, nameOf)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = () => {
    setOpen(false)
    filter.setQuery('')
    filter.setSport('')
  }
  const closeAndReturn = () => {
    close()
    trigger.current?.focus()
  }
  const closeRef = useRef(closeAndReturn)
  closeRef.current = closeAndReturn
  useEffect(() => {
    if (!open) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])
  /** Pfeiltasten wandern durch die Liste; Tab geht wie gewohnt weiter. */
  const onArrow = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const options = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]'))
    const at = options.indexOf(document.activeElement as HTMLElement)
    const next = at < 0 ? 0 : (at + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
    options[next]?.focus()
  }

  if (role !== 'coach') return null
  const active = athletes.find((a) => a.id === activeAthleteId)
  const label = (athlete: (typeof athletes)[number]) => (both && isOwnProfile(athlete) ? t('auth.area.own') : nameOf(athlete.id))

  return (
    <div className="relative min-w-0">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex min-h-11 w-full min-w-11 max-w-[46vw] items-center gap-1.5 rounded-pill header-orb pr-3 pl-1.5 max-[359px]:px-2 text-[13px] font-semibold sm:max-w-none"
      >
        {/* Kürzel wie im Profilkreis; kein <span>, der Name bleibt der einzige. */}
        <i aria-hidden className="grid size-[2.6em] shrink-0 place-items-center rounded-pill bg-[var(--k-deep)] text-[11.5px] font-bold text-[var(--k-deep-ink)] not-italic max-[359px]:hidden">
          {initials(active ? label(active) : '') || <Users size={14} />}
        </i>
        <span className="min-w-0 text-left leading-tight">
          <PersonName name={active ? label(active) : t('coach.unnamed')} clip />
        </span>
        <ChevronDown size={14} className="shrink-0 text-ink-muted" aria-hidden />
      </button>

      {open && (
        <>
          {/* Klick daneben schliesst — ohne Fokusfalle, die Tastaturnutzer
              einsperrt. */}
          <button
            type="button"
            aria-label={t('actions.close')}
            className="fixed inset-0 z-30 cursor-default"
            onClick={close}
          />
          <div className="absolute right-0 z-40 mt-1 flex max-h-[60vh] w-64 max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface-raised shadow-elev-3">
          <RosterFilter filter={filter} className="border-b border-line p-2" />
          <div className="min-h-0 overflow-y-auto">
          {/* In der Liste stehen nur Einträge; «Trainerübersicht» und «Anlegen» sind keine Auswahl. */}
          <div role="listbox" aria-label={t('coach.athletes')} onKeyDown={onArrow}>
            {filter.filtered.map((athlete) => (
              <button
                key={athlete.id}
                type="button"
                role="option"
                aria-selected={athlete.id === activeAthleteId}
                onClick={() => {
                  switchAthlete(athlete.id)
                  closeAndReturn()
                }}
                className={cn(
                  'flex min-h-11 w-full items-center gap-2 px-3 text-left text-[14px] transition-colors hover:bg-surface-sunken',
                  athlete.id === activeAthleteId && 'bg-accent/10',
                )}
              >
                <Check
                  size={14}
                  aria-hidden
                  className={cn(
                    'shrink-0',
                    athlete.id === activeAthleteId ? 'text-accent-text' : 'invisible',
                  )}
                />
                <span className="min-w-0 flex-1 py-1.5 [overflow-wrap:anywhere]"><PersonName name={label(athlete)} /></span>
                <span className="shrink-0 text-[12px] text-ink-muted tabular-nums">
                  {athlete.results.length}
                </span>
              </button>
            ))}
          </div>
            <div className="border-t border-line">
              <Link
                to="/trainer"
                onClick={close}
                className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-[14px] transition-colors hover:bg-surface-sunken"
              >
                <LayoutList size={14} className="shrink-0" aria-hidden />
                {t('coachDash.title')}
              </Link>
            </div>
            <div className="border-t border-line">
              <button
                type="button"
                onClick={() => {
                  addAthlete('')
                  close()
                }}
                className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-[14px] transition-colors hover:bg-surface-sunken"
              >
                <Plus size={14} className="shrink-0" aria-hidden />
                {t('coach.addAthlete')}
              </button>
            </div>
          </div>
          </div>
        </>
      )}
    </div>
  )
}
