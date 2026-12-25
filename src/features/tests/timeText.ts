import type { TFunction } from 'i18next'
import type { TimeNeeded, TimeSpan } from '@/domain/testPreparation'

/** Zeitbedarf eines Tests in Worten (Texte `prep.time.*`, Zusatzteil der Sprache). */
export const showSpan = ({ lo, hi, unit }: TimeSpan, t: TFunction) =>
  lo == null ? t('prep.time.upTo', { time: `${hi}\u00a0${unit}` }) : `${lo === hi ? hi : `${lo}–${hi}`}\u00a0${unit}`

/** «Etwa 10–15 min + deine Zeit über die Strecke»: Summe samt dem, was die Anleitung ohne Zeit nennt. */
export function timeSummary(time: TimeNeeded, t: TFunction): string {
  const sum = [
    ...(time.total ? [time.total.lo == null ? showSpan(time.total, t) : t(time.atLeast ? 'prep.time.atLeast' : 'prep.time.about', { time: showSpan(time.total, t) })] : []),
    ...(time.own ? [t(`prep.time.own.${time.own}`)] : []),
    ...time.extra.map((key) => t(`prep.time.extra.${key}`)),
  ].join(' + ')
  return sum.charAt(0).toLocaleUpperCase() + sum.slice(1)
}
