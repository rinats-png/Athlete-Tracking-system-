import { PersonName } from './PersonName'
import { splitCode } from './nameCode'
import { useAthleteNames } from './useAthleteNames'
import { RosterFilter } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { useBoth } from '@/features/auth/useBoth'
import { isOwnProfile } from '@/domain/athleteName'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, LayoutList, Plus, Users } from 'lucide-react'
import { useAppData } from '@/lib/store/AppDataProvider'
import { Sheet } from '@/components/ui/Sheet'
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

/**
 * Aktive Person in der Kopfzeile: höchstens Vorname(n) und Nachname in je einer
 * Zeile. Ein Wort bricht nie mitten durch — reicht der Platz nicht, endet die
 * Zeile mit «…»; die Kennung Gleichnamiger steht immer ganz darunter.
 */
function ActiveName({ name }: { name: string }) {
  const [base, code] = splitCode(name)
  const words = base.trim().split(/\s+/)
  const lines = words.length > 1 ? [words.slice(0, -1).join(' '), words[words.length - 1]] : words
  return (
    <>
      {lines.map((line, i) => (
        <span key={i} className="block truncate">{line}{i < lines.length - 1 && ' '}</span>
      ))}
      {code && <span className="block whitespace-nowrap">{code}</span>}
    </>
  )
}

export function AthleteSwitcher() {
  const { t } = useTranslation()
  const { role, athletes, activeAthleteId, switchAthlete, addAthlete } = useAppData()
  const [open, setOpen] = useState(false)
  const nameOf = useAthleteNames()
  const both = useBoth()
  // «Beides»: das eigene Profil gehört in den Athletenbereich, nicht in die Auswahl.
  const visible = useMemo(() => athletes.filter((a) => !a.archived && !(both && isOwnProfile(a))), [athletes, both])
  const filter = useRosterFilter(visible, nameOf)
  const close = () => {
    setOpen(false)
    filter.setQuery('')
    filter.setSport('')
  }

  if (role !== 'coach') return null
  const active = athletes.find((a) => a.id === activeAthleteId)
  const label = (athlete: (typeof athletes)[number]) => (both && isOwnProfile(athlete) ? t('auth.area.own') : nameOf(athlete.id))

  return (
    <div className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        title={active ? label(active) : undefined}
        className="flex min-h-11 w-full min-w-11 max-w-[46vw] items-center gap-1.5 rounded-pill header-orb pr-3 pl-1.5 max-[359px]:px-2 text-[13px] font-semibold sm:max-w-none"
      >
        {/* Kürzel wie im Profilkreis; kein <span>, der Name bleibt der einzige. */}
        <i aria-hidden className="grid size-[2.6em] shrink-0 place-items-center rounded-pill bg-[var(--k-deep)] text-[11.5px] font-bold text-[var(--k-deep-ink)] not-italic max-[359px]:hidden">
          {initials(active ? label(active) : '') || <Users size={14} />}
        </i>
        <span className="min-w-0 text-left leading-tight">
          <ActiveName name={active ? label(active) : t('coach.unnamed')} />
        </span>
        <ChevronDown size={14} className="shrink-0 text-ink-muted" aria-hidden />
      </button>

      {/*
        Die Auswahl ist ein Blatt: es passt bei jeder Schriftgrösse und Breite in den
        Bildschirm, rollt als Ganzes, schliesst mit Escape und gibt den Fokus zurück.
      */}
      <Sheet open={open} onClose={close} title={t('coach.athletes')} testId="athlete-sheet">
        <RosterFilter filter={filter} className="sticky top-0 z-10 bg-surface py-2" />
        <ul role="listbox" aria-label={t('coach.athletes')}>
          {filter.filtered.map((athlete) => (
            <li key={athlete.id} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={athlete.id === activeAthleteId}
                onClick={() => {
                  switchAthlete(athlete.id)
                  close()
                }}
                className={cn(
                  'flex min-h-12 w-full items-center gap-2 rounded-[14px] px-2 text-left text-[0.9375rem] transition-colors hover:bg-surface-sunken',
                  athlete.id === activeAthleteId && 'bg-accent/10 font-semibold',
                )}
              >
                <Check size={16} aria-hidden className={cn('shrink-0', athlete.id === activeAthleteId ? 'text-accent-text' : 'invisible')} />
                <span className="min-w-0 flex-1 py-1.5 [overflow-wrap:anywhere]"><PersonName name={label(athlete)} /></span>
                <span className="shrink-0 text-[0.75rem] text-ink-muted tabular-nums">{athlete.results.length}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 border-t border-line pt-1">
          <Link to="/trainer" onClick={close} className="flex min-h-12 w-full items-center gap-2 px-2 text-left text-[0.9375rem]">
            <LayoutList size={16} className="shrink-0" aria-hidden />
            {t('coachDash.title')}
          </Link>
          <button
            type="button"
            onClick={() => {
              addAthlete('')
              close()
            }}
            className="flex min-h-12 w-full items-center gap-2 px-2 text-left text-[0.9375rem]"
          >
            <Plus size={16} className="shrink-0" aria-hidden />
            {t('coach.addAthlete')}
          </button>
        </div>
      </Sheet>
    </div>
  )
}
