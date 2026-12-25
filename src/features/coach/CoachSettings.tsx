import { PersonName } from './PersonName'
import { RepairedNotice } from '@/features/dashboard/RepairedNotice'
import { useAthleteNames } from './useAthleteNames'
import { useBoth } from '@/features/auth/useBoth'
import { readAccount } from '@/features/auth/account'
import { chooseRole } from '@/features/auth/roleSync'
import { isOwnProfile } from '@/domain/athleteName'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Archive, ArchiveRestore, Download, Plus, Trash2, Upload } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useAppData } from '@/lib/store/AppDataProvider'
import { formatDate } from '@/lib/format'
import { downloadFile } from '@/lib/export/csv'
import { BulkAddAthletes } from './BulkAddAthletes'
import { RosterFilter, ShowMore } from './RosterFilter'
import { useRosterFilter } from './useRosterFilter'
import { ConsentForm, ConsentPanel } from './ConsentPanel'
import { useBilling } from '@/features/billing/BillingProvider'
import { teamPool } from '@/lib/supabase/healthRowId'
import type { HandoverOutcome } from '@/lib/store/handover'
import type { AppLocale } from '@/types/domain'
import { importFileTooBig } from '@/domain/fileLimits'

/** Zeilen je Seite der Athletenliste. */
const PAGE = 25

/**
 * Rolle des Geräts und Verwaltung der betreuten Athleten.
 *
 * Kunden eines Trainers haben ausdrücklich kein Konto und keine E-Mail: ein
 * Name genügt. Alles Weitere wäre eine personenbezogene Angabe, die KYDON
 * für seine Aufgabe nicht braucht.
 */
export function CoachSettings({ locale }: { locale: AppLocale }) {
  const { t } = useTranslation()
  const {
    mode,
    role,
    setRole,
    switchArea,
    athletes,
    activeAthleteId,
    switchAthlete,
    addAthlete,
    exportAthleteJson,
    importAthleteJson,
    renameAthlete,
    setConsent,
    archiveAthlete,
    deleteAthlete,
  } = useAppData()
  const nameOf = useAthleteNames()
  const both = useBoth()
  // «Beides»: die Liste führt nur betreute Personen.
  const listed = both ? athletes.filter((a) => !isOwnProfile(a)) : athletes
  const filter = useRosterFilter(listed, nameOf)
  const [limit, setLimit] = useState(PAGE)
  // Die Zeile in Arbeit bleibt stehen: wer beim Umbenennen nicht mehr zur Suche
  // passt, soll nicht unter dem Finger verschwinden.
  // Mit neuer Suche gilt die Ausnahme nicht mehr.
  const [focused, setFocused] = useState<{ id: string; search: string } | null>(null)
  const search = `${filter.query}|${filter.sport}`
  const editing = focused?.search === search ? focused.id : null
  const inFilter = new Set(filter.filtered.map((a) => a.id))
  const matching = listed.filter((a) => inFilter.has(a.id) || a.id === editing)
  const shown = matching.filter((a, i) => i < limit || a.id === editing || a.id === activeAthleteId)
  const toggleBoth = (on: boolean) => {
    void chooseRole(on || role === 'coach' ? 'coach' : 'athlete', on)
    if (on) switchArea(role === 'coach' ? 'coach' : 'athlete')
  }
  // Im Team löscht nur der Inhaber, und zwar in der Teamverwaltung (`TeamPanel`).
  const team = useBilling().coach?.team
  const inTeam = team != null || teamPool() != null
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [handover, setHandover] = useState<HandoverOutcome | null>(null)
  const [handoverTooBig, setHandoverTooBig] = useState(false)

  const anchor = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (window.location.hash !== '#betreute-athleten') return
    // Erst nach dem Seitenaufbau, sonst schiebt der Inhalt darüber das Ziel weg.
    const timer = window.setTimeout(() => anchor.current?.scrollIntoView(), 150)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <Panel>
      {/* Sprungziel aus dem Trainerbereich (Audit 6). */}
      <span id="betreute-athleten" ref={anchor} className="block scroll-mt-24" />
      <PanelHeader title={t('coach.title')} note={t('coach.hint')} />
      <div className="space-y-4 px-4 py-4">
        <div>
          <SegmentedControl<'solo' | 'coach'>
            label={t(both ? 'auth.area.label' : 'coach.role')}
            value={role}
            onChange={both ? (next) => switchArea(next === 'coach' ? 'coach' : 'athlete') : setRole}
            options={[
              { value: 'solo', label: t(both ? 'auth.area.athlete' : 'coach.roleSolo') },
              { value: 'coach', label: t(both ? 'auth.area.coach' : 'coach.roleCoach') },
            ]}
          />
          {!both && (
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
              {t(`coach.roleHint.${role}`)}
            </p>
          )}
          {mode !== 'demo' && readAccount() && (
            <label className="mt-2 flex min-h-11 items-start gap-2 py-1">
              <input type="checkbox" className="mt-1" checked={both} onChange={(e) => toggleBoth(e.target.checked)} />
              <span className="text-[13px]">
                {t('auth.role.both')}
                <span className="block text-[12px] leading-relaxed text-ink-muted">{t('auth.roleHint.both')}</span>
              </span>
            </label>
          )}
        </div>

        {role === 'coach' && (
          <div className="border-t border-line pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="label-tag">{t('coach.athletes')}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  // Sonst bliebe die neue, noch namenlose Person hinter der Suche verborgen.
                  filter.setQuery('')
                  filter.setSport('')
                  addAthlete('')
                }}
              >
                <Plus size={13} aria-hidden />
                {t('coach.addAthlete')}
              </Button>
            </div>
            <BulkAddAthletes />
            <RosterFilter filter={filter} className="mt-2" />
            {inTeam && <p className="mt-2 text-[12px] text-ink-muted" data-testid="coach-delete-team">{t(team?.role === 'owner' ? 'coach.deleteTeamOwner' : 'coach.deleteTeamMember')}</p>}

            <ul className="mt-2 divide-y divide-line border border-line">
              {shown.map((athlete) => (
                <li key={athlete.id} className="px-3 py-2.5" onFocus={() => setFocused({ id: athlete.id, search })}>
                  {/* Eigene Zeile für den Namen, wenn es eng wird: die Knöpfe bleiben 44 px,
                      Löschen steht mit Abstand zum Archivieren. */}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={athlete.name}
                      maxLength={120}
                      placeholder={athlete.profile.firstName || t('coach.unnamed')}
                      aria-label={t('coach.nameOf', {
                        name: nameOf(athlete.id),
                      })}
                      onChange={(e) => renameAthlete(athlete.id, e.target.value)}
                      className="h-11 min-w-0 flex-[1_1_12rem] border border-line bg-surface-sunken px-2.5 text-[16px]"
                    />
                    <Button
                      variant={athlete.id === activeAthleteId ? 'primary' : 'outline'}
                      size="sm"
                      disabled={athlete.id === activeAthleteId || athlete.archived}
                      onClick={() => switchAthlete(athlete.id)}
                    >
                      {athlete.id === activeAthleteId ? t('coach.active') : t('coach.select')}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="ml-auto shrink-0"
                      aria-label={t(athlete.archived ? 'coach.restore' : 'coach.archive')}
                      onClick={() => archiveAthlete(athlete.id, !athlete.archived)}
                    >
                      {athlete.archived ? (
                        <ArchiveRestore size={14} aria-hidden />
                      ) : (
                        <Archive size={14} aria-hidden />
                      )}
                    </Button>
                    {!inTeam && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="ml-3 shrink-0"
                        aria-label={t('coach.delete')}
                        disabled={athletes.length < 2}
                        onClick={() => setConfirmDelete(athlete.id)}
                      >
                        <Trash2 size={14} aria-hidden />
                      </Button>
                    )}
                  </div>

                  <ConsentPanel
                    athlete={athlete}
                    onChange={(consent) => setConsent(athlete.id, consent)}
                  />
                  <ConsentForm athlete={athlete} />

                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        const json = await exportAthleteJson(athlete.id)
                        if (json)
                          downloadFile(
                            `kydon-athlet-${athlete.id.slice(0, 8)}.json`,
                            json,
                            'application/json',
                          )
                      }}
                    >
                      <Upload size={13} aria-hidden />
                      {t('coach.handoverExport')}
                    </Button>
                  </div>

                  <p className="mt-1 text-[12px] text-ink-muted">
                    {t('coach.meta', {
                      results: athlete.results.length,
                      assessments: athlete.assessments.length,
                      since: formatDate(athlete.createdAt, locale),
                    })}
                    {athlete.archived && ` · ${t('coach.archived')}`}
                    {/* Gleiche Namen: die Kennung, unter der die Person überall erscheint. */}
                    {nameOf(athlete.id) !== (athlete.name.trim() || athlete.profile.firstName) && <> · <PersonName name={nameOf(athlete.id)} /></>}
                  </p>

                  {!inTeam && confirmDelete === athlete.id && (
                    <div className="mt-2 rounded-[14px] bg-critical/10 px-3 py-2">
                      <p className="text-[12px] leading-snug text-ink-secondary">
                        {t('coach.deleteHint', {
                          count: athlete.results.length,
                          name: nameOf(athlete.id),
                        })}
                      </p>
                      <div className="mt-2 flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            deleteAthlete(athlete.id)
                            setConfirmDelete(null)
                          }}
                        >
                          {t('coach.deleteConfirm')}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(null)}>
                          {t('actions.cancel')}
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <ShowMore rest={matching.length - shown.length} onMore={() => setLimit((n) => n + PAGE)} />

            {/* --- Aufnehmen ------------------------------------------- */}
            <div className="mt-3 border border-line px-3 py-3">
              <span className="label-tag">{t('coach.handover')}</span>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-secondary">
                {t('coach.handoverHint')}
              </p>
              <p className="mt-1 text-[12px] text-ink-muted">{t('coach.handoverAdded')}</p>
              <label className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2 border border-line px-3 text-[13px]">
                <Download size={13} aria-hidden />
                {t('coach.handoverImport')}
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={async (event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    if (!file) return
                    setHandoverTooBig(importFileTooBig(file.size))
                    if (importFileTooBig(file.size)) return setHandover(null)
                    const outcome = await importAthleteJson(await file.text())
                    setHandover(outcome)
                  }}
                />
              </label>
              {handoverTooBig && (
                <p role="alert" className="mt-2 text-[12px] text-critical">
                  {t('file.err.too_big')}
                </p>
              )}
              {handover && (
                <p className="mt-2 text-[12px] text-ink-secondary">
                  {handover.ok
                    ? t('coach.handoverDone', {
                        name:
                          athletes.find((a) => a.id === handover.athleteId)?.name ||
                          t('coach.unnamed'),
                        results: handover.results,
                      })
                    : t(`coach.handoverError.${handover.error ?? 'unknown_format'}`)}
                </p>
              )}
              {handover && handover.repaired.length > 0 && (
                <div role="status" className="mt-2 border-l-2 border-critical bg-critical/10 px-3 py-2 text-[13px] text-ink-secondary">
                  <RepairedNotice entries={handover.repaired} onConfirm={() => setHandover({ ...handover, repaired: [] })} />
                </div>
              )}
            </div>

            <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
              {t('coach.privacyNote')}
            </p>
          </div>
        )}
      </div>
    </Panel>
  )
}
