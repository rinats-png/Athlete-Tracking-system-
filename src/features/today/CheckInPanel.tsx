import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Sheet } from '@/components/ui/Sheet'
import { cn } from '@/lib/utils'
import { useAppData } from '@/lib/store/AppDataProvider'
import { checkinsOf, CHECKIN_FIELDS, type CheckinField } from '@/domain/checkin'
import { entryOn, localDay } from '@/domain/diary'
import { refreshToday, useToday } from '@/features/shared/useToday'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { checkinShareEnabled } from '@/lib/checkinShare'
import { publishCheckins, withdrawCheckins, type ShareResult } from '@/lib/supabase/checkinShare'

/**
 * Der 15-Sekunden-Check-in (Produktdoktrin §4, §32).
 *
 * Drei Fragen, drei Antippen, ein Knopf. Die Werte landen im Tagebuch — es ist
 * derselbe Eintrag, nur schneller. Selbsteinschätzung, keine Messung.
 *
 * RUHIGES DESIGN (27.10.): auf «Heute» steht nur eine Zeile; der Check-in
 * selbst läuft in einem Blatt, eine Frage je Schritt mit großer Antwort.
 *
 * Teilen mit dem Trainer: aus, bis der Athlet es einschaltet, und nur, wenn der
 * Bau-Schalter an ist. Ausschalten löscht die geteilten Zeilen. Der Check-in
 * selbst funktioniert ohne Konto und ohne Netz.
 */
export function CheckInPanel({ className, autoOpen = false }: { className?: string; autoOpen?: boolean }) {
  const { t } = useTranslation()
  const { activeAthleteId, diary, saveDiaryEntry, shareCheckins, setShareCheckins } = useAppData()
  const locale = useLocale()
  const day = useToday()
  const saved = entryOn(diary, day)
  // Nur das selbst Angetippte: es übersteht den Tageswechsel, und vom Vortag
  // wandert nichts mit. Alles andere zeigt den Stand des heutigen Eintrags.
  const [picked, setPicked] = useState<Partial<Record<CheckinField, number>>>({})
  const values: Record<CheckinField, number | null> = {
    energy: picked.energy ?? saved?.energy ?? null,
    soreness: picked.soreness ?? saved?.soreness ?? null,
    stress: picked.stress ?? saved?.stress ?? null,
  }
  const [open, setOpen] = useState(autoOpen)
  // Der Tag, an dem das Blatt geöffnet wurde: weicht er ab, sagt das Blatt, wohin gespeichert wird.
  const [openedOn, setOpenedOn] = useState(localDay)
  const [step, setStep] = useState(0)
  const [savedOn, setSavedOn] = useState<string | null>(null)
  const done = savedOn != null
  const [shareNote, setShareNote] = useState<ShareResult | null>(null)
  const any = CHECKIN_FIELDS.some((f) => values[f] != null)
  const savedAny = CHECKIN_FIELDS.some((f) => saved?.[f] != null)

  useEffect(() => {
    // Ein anderer Athlet: nichts Angetipptes mitnehmen.
    setPicked({})
  }, [activeAthleteId])

  const save = async () => {
    // Der Tag beim Antippen, nicht der beim Zeichnen.
    const at = localDay()
    const now = entryOn(diary, at)
    const entry = {
      energy: picked.energy ?? now?.energy ?? null,
      soreness: picked.soreness ?? now?.soreness ?? null,
      stress: picked.stress ?? now?.stress ?? null,
    }
    refreshToday()
    // Seit dem Zeichnen ein neuer Tag und nichts Angetipptes für ihn: die Anzeige erneuert sich.
    if (CHECKIN_FIELDS.every((f) => entry[f] == null)) return
    saveDiaryEntry(at, entry)
    setPicked({})
    setSavedOn(at)
    if (shareCheckins && checkinShareEnabled()) {
      const list = checkinsOf([...diary.filter((e) => e.day !== at), { day: at, ...entry } as never])
      setShareNote(await publishCheckins(list))
    }
  }

  const toggleShare = async (on: boolean) => {
    setShareCheckins(on)
    setShareNote(null)
    if (on) setShareNote(await publishCheckins(checkinsOf(diary)))
    else setShareNote(await withdrawCheckins())
  }

  const field = CHECKIN_FIELDS[step]
  const last = step === CHECKIN_FIELDS.length - 1
  const summary = CHECKIN_FIELDS.filter((f) => saved?.[f] != null).map((f) => `${t(`checkin.field.${f}`)} ${saved?.[f]}`).join(' · ')

  return (
    <>
      <div className={cn('panel flex min-h-16 items-center gap-3 px-4 py-3', className)} data-testid="checkin-row">
        <span className="min-w-0 flex-1">
          <span className="block text-[16px]">{t('checkin.screenTitle')}</span>
          <span className="block truncate text-[13px] text-ink-secondary">{savedAny ? summary : t('checkin.rowSub')}</span>
        </span>
        <button type="button" onClick={() => { setStep(0); setSavedOn(null); setPicked({}); setOpenedOn(localDay()); setOpen(true) }} data-testid="checkin-open" className="min-h-11 rounded-pill bg-surface-raised px-4 text-[14px] font-semibold">
          {savedAny ? t('checkin.edit') : t('checkin.open')}
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={done ? t('checkin.saved') : undefined} label={t('checkin.screenTitle')} testId="checkin-panel">
        {!done ? (
          <div>
            <div className="flex gap-1.5" aria-hidden>
              {CHECKIN_FIELDS.map((f, i) => <span key={f} className={cn('h-1 flex-1 rounded-pill', i <= step ? 'bg-accent' : 'bg-line')} />)}
            </div>
            <p className="mt-6 text-center text-[13px] text-ink-secondary">{t('checkin.step', { n: step + 1, of: CHECKIN_FIELDS.length })}</p>
            <p className="mt-1 text-center font-display text-[30px] leading-tight font-semibold" id={`checkin-q-${field}`}>{t(`checkin.field.${field}`)}</p>
            <p className="mt-3 text-center font-display text-[96px] leading-none font-semibold text-accent-text" aria-hidden>{values[field] ?? '–'}</p>
            <div role="radiogroup" aria-labelledby={`checkin-q-${field}`} className="mt-4 flex justify-between gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={values[field] === n}
                  // Der Tageswechsel zeigt sich beim Tipp, nicht erst beim nächsten Zeitgeber.
                  onClick={() => { refreshToday(); setPicked((cur) => ({ ...cur, [field]: n })) }}
                  className={cn('grid size-14 place-items-center rounded-full text-[19px] font-semibold', values[field] === n ? 'bg-accent text-accent-ink' : 'bg-surface-raised')}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-[12px] text-ink-secondary"><span>{t('checkin.scale.low')}</span><span>{t('checkin.scale.high')}</span></div>
            <p className="mt-5 text-center text-[12px] text-ink-muted">{t('checkin.note')}</p>
            {openedOn !== day && <p role="alert" className="mt-2 text-center text-[13px]" data-testid="checkin-new-day">{t('checkin.newDay', { date: formatDate(day, locale) })}</p>}
            <div className="mt-4 flex gap-2">
              {step > 0 && <button type="button" onClick={() => setStep(step - 1)} data-testid="checkin-back" className="min-h-14 rounded-pill bg-surface-raised px-5 text-[15px] font-semibold">{t('checkin.back')}</button>}
              {last ? (
                <button type="button" onClick={() => void save()} disabled={!any} data-testid="checkin-save" className="min-h-14 flex-1 rounded-pill bg-accent text-[16px] font-semibold text-accent-ink disabled:opacity-45">{t('checkin.save')}</button>
              ) : (
                <button type="button" onClick={() => setStep(step + 1)} data-testid="checkin-next" className="min-h-14 flex-1 rounded-pill bg-accent text-[16px] font-semibold text-accent-ink">{t('checkin.next')}</button>
              )}
            </div>
          </div>
        ) : (
          <div>
            <p role="status" className="text-[15px] text-ink-secondary" data-testid="checkin-saved">{summary || t('checkin.saved')}</p>
            {openedOn !== savedOn && <p role="status" className="mt-2 text-[13px]" data-testid="checkin-saved-day">{t('diary.newDayBooked', { date: formatDate(savedOn, locale) })}</p>}
            {checkinShareEnabled() && (
              <div className="mt-4 rounded-2xl bg-surface-raised px-4 py-3" data-testid="checkin-share">
                <label className="flex min-h-11 items-center gap-3 text-[15px]">
                  <input type="checkbox" checked={shareCheckins} onChange={(e) => void toggleShare(e.target.checked)} className="size-5 accent-[var(--accent)]" data-testid="checkin-share-toggle" />
                  <span>{t('checkin.share.label')}</span>
                </label>
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-secondary">{t('checkin.share.hint')}</p>
                {shareNote && shareNote !== 'ok' && (
                  <p role="status" className="mt-1 text-[12.5px] text-ink-secondary" data-testid="checkin-share-note">
                    {t(`checkin.share.note.${shareNote}`)}
                  </p>
                )}
              </div>
            )}
            <div className="mt-4 flex items-center gap-3">
              <button type="button" onClick={() => setOpen(false)} data-testid="checkin-done" className="min-h-14 flex-1 rounded-pill bg-accent text-[16px] font-semibold text-accent-ink">{t('checkin.done')}</button>
              <Link to="/tagebuch" className="inline-flex min-h-11 items-center px-2 text-[14px] text-accent-text underline underline-offset-2">{t('checkin.diary')}</Link>
            </div>
          </div>
        )}
      </Sheet>
    </>
  )
}
