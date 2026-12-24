import { CHECKIN_FIELDS } from '@/domain/checkin'
import { entryOn, localDay } from '@/domain/diary'
import { formatNumber } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { useLocale } from '@/features/shared/useLocale'
import { Pencil } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { useTranslation } from 'react-i18next'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { CheckInPanel } from './CheckInPanel'

/** Der Check-in als eigener Bildschirm — derselbe Baustein wie auf «Heute». */
export function CheckInScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { diary } = useAppData()
  const entry = entryOn(diary, localDay())
  return (
    <div data-testid="checkin-screen">
      <ScreenHeader eyebrow={t('checkin.eyebrow')} title={t('checkin.screenTitle')} intro={t('checkin.intro')} />
      <div className="max-w-xl">
        <CheckInPanel autoOpen />
        {entry && (
          <div className="mt-3 space-y-3" data-testid="checkin-overview">
            {CHECKIN_FIELDS.filter((f) => entry[f] != null).map((f) => (
              <section key={f} className="panel p-4">
                <p className="flex justify-between text-[14px]"><span className="font-semibold">{t(`checkin.field.${f}`)}</span><span>{t('checkin.of5', { n: entry[f] })}</span></p>
                <div className="mt-2 grid grid-cols-5 gap-2" aria-hidden>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span key={n} className={`grid h-10 place-items-center rounded-[12px] text-[13px] font-semibold ${entry[f] === n ? 'bg-accent text-accent-ink' : 'bg-surface-sunken text-ink-secondary'}`}>{n}</span>
                  ))}
                </div>
              </section>
            ))}
            {(entry.sleepHours != null || entry.weightKg != null) && (
              <div className="grid grid-cols-2 gap-3">
                {entry.sleepHours != null && <div className="panel p-4"><p className="text-[12px] text-ink-secondary">{t('diary.fields.sleepHours')}</p><p className="readout mt-1 text-[18px] font-bold">{formatNumber(entry.sleepHours, locale, 1)} h</p></div>}
                {entry.weightKg != null && <div className="panel p-4"><p className="text-[12px] text-ink-secondary">{t('diary.fields.weightKg')}</p><p className="readout mt-1 text-[18px] font-bold">{formatNumber(entry.weightKg, locale, 1)} kg</p></div>}
              </div>
            )}
            <Button asChild variant="primary" size="md" className="w-full">
              <Link to="/tagebuch">{t('checkin.editEntry')}<Pencil size={16} aria-hidden /></Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
