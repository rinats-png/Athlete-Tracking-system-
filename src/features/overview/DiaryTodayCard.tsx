import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { TapScale } from '@/components/ui/TapScale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { entryOn, hasCore, localDay } from '@/domain/diary'
import { refreshToday, useToday } from '@/features/shared/useToday'
import { RestDayControl } from '@/features/shared/RestDayControl'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'

/**
 * Der heutige Tag, direkt in der Übersicht.
 *
 * DER GANZE SINN VON SCHICHT S1 steckt in dieser Karte: Wer die App
 * öffnet, kann in zwei Tipps festhalten, wie der Tag war — ohne einen
 * Bildschirm zu wechseln. Ist der Tag schon erfasst, sagt die Karte das und
 * führt zum Tagebuch; sie fragt nicht zweimal.
 *
 * Nur die Energie steht hier, nicht Gewicht und Schlaf: eine Zahl zu tippen
 * braucht die Tastatur, eine Stufe zu tippen nicht. Die Karte soll der
 * leichteste Eintrag der App sein.
 */
export function DiaryTodayCard({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const { t } = useTranslation()
  const { diary, saveDiaryEntry } = useAppData()
  const today = useToday()
  const entry = entryOn(diary, today)
  const done = entry != null && hasCore(entry)
  const locale = useLocale()
  // Der Tag, für den ein Tipp gebucht wurde, während die Karte noch den Vortag zeigte.
  const [booked, setBooked] = useState<string | null>(null)

  const rate = (v: number | null) => {
    // Der Tag beim Antippen zählt: nichts auf den Vortag, nichts still verwerfen.
    const at = localDay()
    // Die Karte zeigte den Vortag: ein dort gewählter Wert hebt am neuen Tag nichts auf.
    const next = at !== today && v == null ? (entry?.energy ?? null) : v
    saveDiaryEntry(at, { energy: next })
    setBooked(at === today ? null : at)
    refreshToday()
  }

  return (
    <Panel className={className} style={style} data-testid="diary-today">
      <PanelHeader title={t('diary.card.title')} subtitle={done ? t('diary.card.done') : t('diary.card.ask')} />
      <div className="px-4 py-3">
        <TapScale
          label={t('diary.fields.energy')}
          value={entry?.energy ?? null}
          onChange={rate}
          lowLabel={t('diary.scale.low')}
          highLabel={t('diary.scale.high')}
        />
        {booked === today && <p className="mt-1 text-[12.5px] text-ink-secondary" role="alert" data-testid="new-day-booked">{t('diary.newDayBooked', { date: formatDate(booked, locale) })}</p>}
        <RestDayControl className="mt-3" />
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link to="/tagebuch">
            {done ? t('diary.card.open') : t('diary.card.more')}
            <ArrowRight size={14} aria-hidden />
          </Link>
        </Button>
      </div>
    </Panel>
  )
}
