import { useMemo } from 'react'
import type { TFunction } from 'i18next'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getTest } from '@/data/testCatalog'
import { axisLabel } from '@/data/profileAxes'
import { centerLine, DeviationNote, standingText } from '@/features/shared/standing'
import { heldText } from '@/features/shared/situationText'
import { useLocale } from '@/features/shared/useLocale'
import { staerkenProfil, type Aussage, type RuhtGrund, type StaerkenProfil } from '@/domain/staerken'
import { useAppData } from '@/lib/store/AppDataProvider'
import { formatDate } from '@/lib/format'
import { formatGoalValue } from '@/lib/resultView'
import { pick } from '@/i18n/pick'

export function useStaerken(): StaerkenProfil {
  const { data, coachMaxAge } = useAppData()
  return useMemo(() => staerkenProfil(data, new Date(), coachMaxAge), [data, coachMaxAge])
}

/** Warum etwas ruht, immer mit dem Datum der Messung. */
export const ruhtText = (grund: RuhtGrund, performedAt: string, t: TFunction, locale: ReturnType<typeof useLocale>) =>
  t(`profilBezug.focus.ruht_${grund}`, { date: formatDate(performedAt, locale) })

/** Eine Zeile je ruhendem Hinweis: Test, was offen war, Grund und Datum. */
export function RuhendZeile({ eintrag }: { eintrag: StaerkenProfil['ruhend'][number] }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { testSlug } = eintrag
  const value = (v: number) => formatGoalValue(testSlug, v, eintrag.art === 'ziel' ? eintrag.progress.goal : v, locale)
  return (
    <li className="text-[13px] leading-relaxed text-ink-secondary" data-testid={`ruhend-${eintrag.art}-${testSlug}`}>
      <Link to={`/tests/${testSlug}/details`} className="inline-flex min-h-11 items-center font-medium text-ink underline-offset-2 [overflow-wrap:anywhere] hover:underline">{pick(getTest(testSlug)?.name, locale) ?? testSlug}</Link>
      <p>{eintrag.art === 'ziel' ? t('athleteToday.start.goal.sub', { goal: value(eintrag.progress.goal), current: value(eintrag.progress.current) }) : t('profilBezug.focus.ruhtRueckschritt')}</p>
      <p>{ruhtText(eintrag.grund, eintrag.performedAt, t, locale)}</p>
    </li>
  )
}

/** Eine Zeile je Aussage: Test oder Fähigkeit, Befund und immer die Grundlage. */
export function AussageZeile({ aussage }: { aussage: Aussage }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const slug = aussage.grundlage === 'anforderung' ? null : aussage.testSlug
  const name = aussage.grundlage === 'anforderung' ? axisLabel(aussage.axisId, t, locale) : (pick(getTest(aussage.testSlug)?.name, locale) ?? aussage.testSlug)
  return (
    <li className="px-4 py-2.5 print:px-0" data-testid={`aussage-${aussage.grundlage}-${aussage.art}`}>
      <p className="text-[15px] font-medium [overflow-wrap:anywhere]">
        {slug ? <Link to={`/tests/${slug}/details`} className="underline-offset-2 hover:underline">{name}</Link> : name}
      </p>
      <p className="text-[13px] text-ink-secondary">{befund(aussage, t, locale)}</p>
      {aussage.grundlage === 'vergleich' && (
        <>
          <p className="text-[12px] text-ink-muted">{centerLine(aussage.vergleich.comparison, t, locale)}</p>
          {/* Die Lage in einer Gruppe steht nie ohne ihre Quelle da. */}
          <p className="text-[12px] text-ink-muted [overflow-wrap:anywhere]">{t('result.source', { study: aussage.vergleich.comparison.entry.source.study })}</p>
          <DeviationNote entry={aussage.vergleich.comparison.entry} />
        </>
      )}
      <p className="text-[12px] text-ink-muted">
        {t(`staerken.grundlage.${aussage.grundlage}`)}
        {aussage.grundlage !== 'anforderung' && ` · ${formatDate(aussage.performedAt, locale)}`}
      </p>
      {aussage.grundlage === 'anforderung' && aussage.testSlugs.length > 0 && (
        <p className="mt-1 flex flex-wrap gap-x-3 text-[13px]">
          {aussage.testSlugs.map((s) => (
            <Link key={s} to={`/tests/${s}`} className="inline-flex min-h-11 items-center underline underline-offset-2 print:hidden">
              {pick(getTest(s)?.name, locale)}
            </Link>
          ))}
        </p>
      )}
    </li>
  )
}

function befund(a: Aussage, t: TFunction, locale: ReturnType<typeof useLocale>): string {
  if (a.grundlage === 'entwicklung') {
    if (a.art === 'unveraendert') return t('staerken.unveraendert')
    if (a.art === 'gehalten') return heldText(a.testSlug, a.held, t, locale)
    if (a.art === 'ohne_urteil') return t('staerken.ohneUrteil')
    if (a.art === 'nicht_vergleichbar' && a.hinweis === 'staerken.abgebrochen') return t(a.hinweis)
    if (a.art === 'nicht_vergleichbar') return [t('staerken.nichtVergleichbar'), a.hinweis && t(a.hinweis)].filter(Boolean).join(' ')
    // Eine einzelne Messung: nächster Schritt ist die Wiederholung, nicht Training.
    return [
      t(a.art === 'fortschritt' ? 'staerken.gestiegen' : 'staerken.gesunken'),
      'bestaetigung' in a && a.bestaetigung && t(`development.confirmation.${a.bestaetigung}`),
      a.art === 'moeglichkeit' && t('staerken.nochmal'),
    ].filter(Boolean).join(' ')
  }
  if (a.grundlage === 'anforderung') return t(`staerken.${a.grund}`, { datum: a.zuletzt ? formatDate(a.zuletzt, locale) : '' })
  if (a.grundlage === 'ziel') {
    const { goal, remaining, reached, current } = a.progress
    const value = (v: number) => formatGoalValue(a.testSlug, v, goal, locale)
    const text = reached ? t('staerken.zielErreicht', { goal: value(goal), current: value(current) })
      // Ein Rest, der gerundet null ist, heisst «fast», nicht «noch 0».
      : remaining === 0 ? t('outlook.goal.almost') : t('staerken.zielOffen', { rest: formatGoalValue(a.testSlug, remaining, remaining, locale), goal: value(goal) })
    // Einheiten wie «Wdh.» enden selbst auf einen Punkt.
    return (a.knapp ? `${text} ${t('staerken.knapp')}` : text).replaceAll('..', '.')
  }
  return t('staerken.inGruppe', { lage: standingText(a.vergleich.comparison, t, locale), group: pick(a.vergleich.group.label, locale), n: a.vergleich.group.persons })
}

export function AussagenListe({ aussagen, leer, limit }: { aussagen: Aussage[]; leer?: string; limit?: number }) {
  const { t } = useTranslation()
  const shown = limit ? aussagen.slice(0, limit) : aussagen
  if (!shown.length) return leer ? <p className="px-4 py-3 text-[13px] leading-relaxed text-ink-secondary print:px-0">{leer}</p> : null
  return (
    <>
      <ul className="divide-y divide-line">
        {shown.map((a, i) => (
          <AussageZeile key={`${a.grundlage}-${a.art}-${a.grundlage === 'anforderung' ? a.axisId : a.testSlug}-${i}`} aussage={a} />
        ))}
      </ul>
      {aussagen.length > shown.length && (
        <p className="border-t border-line px-4 py-2 text-[12px] text-ink-muted">
          <Link to="/analyse" className="underline underline-offset-2">{t('staerken.weitere', { count: aussagen.length - shown.length })}</Link>
        </p>
      )}
    </>
  )
}

/** Der ehrliche Leertext mit dem nächsten Schritt. */
export function leerText(profil: StaerkenProfil, t: TFunction): string {
  if (profil.naechsterSchritt === 'leer') return t('staerken.leer')
  return profil.naechsterSchritt ? `${t('staerken.leer')} ${t(`staerken.schritt.${profil.naechsterSchritt}`)}` : t('staerken.keine')
}

/** «Ohne Befund» gilt nicht, wenn darin eine anhaltende Veränderung steht. */
export const verlaufTitel = (profil: StaerkenProfil) => (profil.verlauf.some((a) => a.art === 'gehalten') ? 'staerken.verlaufGehalten' : 'staerken.verlauf')

/** Alle Gruppen untereinander, jede mit Überschrift; leere entfallen. */
export function StaerkenAlle({ profil }: { profil: StaerkenProfil }) {
  const { t } = useTranslation()
  const { data } = useAppData()
  const groups = [
    ['overview.strengths', profil.staerken],
    ['staerken.moeglichkeiten', profil.moeglichkeiten],
    ['staerken.fortschritte', profil.fortschritte],
    ['staerken.lagen', profil.lagen],
    [verlaufTitel(profil), profil.verlauf],
    ['staerken.offen', profil.offen],
  ] as const
  return (
    <div data-testid="staerken-alle">
      {profil.naechsterSchritt && <p className="px-4 py-3 text-[13px] leading-relaxed text-ink-secondary print:px-0">{leerText(profil, t)}</p>}
      {groups.map(([key, aussagen]) =>
        aussagen.length ? (
          <section key={key}>
            <h3 className="label-tag px-4 pt-3 print:px-0">{t(key)}</h3>
            <AussagenListe aussagen={aussagen} />
          </section>
        ) : null,
      )}
      {profil.ruhend.length > 0 && (
        <section data-testid="staerken-ruhend">
          <h3 className="label-tag px-4 pt-3 print:px-0">{t('staerken.ruhend')}</h3>
          <ul className="px-4 pb-2 print:px-0 [&>li+li]:mt-2">
            {profil.ruhend.map((r) => <RuhendZeile key={`${r.art}-${r.testSlug}`} eintrag={r} />)}
          </ul>
        </section>
      )}
      {!data.profile.disciplineId && <p className="px-4 py-2 text-[13px] text-ink-secondary print:px-0">{t('staerken.ohneDisziplin')}</p>}
      <p className="border-t border-line px-4 py-3 text-[12px] leading-relaxed text-ink-muted print:px-0">{t('staerken.methode')}</p>
    </div>
  )
}
