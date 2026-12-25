import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Sheet } from '@/components/ui/Sheet'
import { cn } from '@/lib/utils'
import { useAppData } from '@/lib/store/AppDataProvider'
import { checkinsOf, CHECKIN_FIELDS, type CheckinField } from '@/domain/checkin'
import { entryOn, toDay } from '@/domain/diary'
import { loadExtra } from '@/i18n'
import { checkinShareEnabled } from '@/lib/checkinShare'
import { publishCheckins, withdrawCheckins, type ShareResult } from '@/lib/supabase/checkinShare'

// Nachgeladen samt Zusatztexten: Der Hinweis ist selten, das Startpaket trägt ihn nicht mit.
const StoreOwnerNotice = lazy(() => Promise.all([import('@/features/shared/StoreOwnerNotice'), loadExtra()]).then(([m]) => ({ default: m.StoreOwnerNotice })))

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
  const { diary, saveDiaryEntry, shareCheckins, setShareCheckins } = useAppData()
  const day = toDay(new Date())
  const saved = entryOn(diary, day)
  const [values, setValues] = useState<Record<CheckinField, number | null>>({
    energy: saved?.energy ?? null,
    soreness: saved?.soreness ?? null,
    stress: saved?.stress ?? null,
  })
  const [open, setOpen] = useState(autoOpen)
  const [step, setStep] = useState(0)
  const [done, setDone] = useState(false)
  const [shareNote, setShareNote] = useState<ShareResult | null>(null)
  const any = CHECKIN_FIELDS.some((f) => values[f] != null)
  const savedAny = CHECKIN_FIELDS.some((f) => saved?.[f] != null)

  useEffect(() => {
    // Ein anderer Tag oder ein anderer Athlet: die Anzeige folgt dem Bestand.
    setValues({ energy: saved?.energy ?? null, soreness: saved?.soreness ?? null, stress: saved?.stress ?? null })
  }, [saved?.energy, saved?.soreness, saved?.stress, day])

  const save = async () => {
    saveDiaryEntry(day, { energy: values.energy, soreness: values.soreness, stress: values.stress })
    setDone(true)
    if (shareCheckins && checkinShareEnabled()) {
      const list = checkinsOf([...diary.filter((e) => e.day !== day), { day, ...values } as never])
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
        <button type="button" onClick={() => { setStep(0); setDone(false); setOpen(true) }} data-testid="checkin-open" className="min-h-11 rounded-pill bg-surface-raised px-4 text-[14px] font-semibold">
          {savedAny ? t('checkin.edit') : t('checkin.open')}
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={done ? t('checkin.saved') : undefined} testId="checkin-panel">
        {!done ? (
          <div>
            <div className="flex gap-1.5" aria-hidden>
              {CHECKIN_FIELDS.map((f, i) => <span key={f} className={cn('h-1 flex-1 rounded-pill', i <= step ? 'bg-accent' : 'bg-line')} />)}
            </div>
            <p className="mt-6 text-center text-[13px] text-ink-secondary">{t('checkin.step', { n: step + 1, of: CHECKIN_FIELDS.length })}</p>
            <p className="mt-1 text-center font-display text-[30px] leading-tight font-bold" id={`checkin-q-${field}`}>{t(`checkin.field.${field}`)}</p>
            <p className="mt-3 text-center font-display text-[96px] leading-none font-bold text-accent-text" aria-hidden>{values[field] ?? '–'}</p>
            <div role="radiogroup" aria-labelledby={`checkin-q-${field}`} className="mt-4 flex justify-between gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={values[field] === n}
                  onClick={() => setValues((cur) => ({ ...cur, [field]: n }))}
                  className={cn('grid size-14 place-items-center rounded-full text-[19px] font-semibold', values[field] === n ? 'bg-accent text-accent-ink' : 'bg-surface-raised')}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-[12px] text-ink-secondary"><span>{t('checkin.scale.low')}</span><span>{t('checkin.scale.high')}</span></div>
            <p className="mt-5 text-center text-[12px] text-ink-muted">{t('checkin.note')}</p>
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
            {checkinShareEnabled() && (
              <div className="mt-4 rounded-2xl bg-surface-raised px-4 py-3" data-testid="checkin-share">
                <label className="flex min-h-11 items-center gap-3 text-[15px]">
                  <input type="checkbox" checked={shareCheckins} onChange={(e) => void toggleShare(e.target.checked)} className="size-5 accent-[var(--accent)]" data-testid="checkin-share-toggle" />
                  <span>{t('checkin.share.label')}</span>
                </label>
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-secondary">{t('checkin.share.hint')}</p>
                {shareNote === 'not_own_store' && (
                  <Suspense fallback={null}>
                    <StoreOwnerNotice />
                  </Suspense>
                )}
                {shareNote && shareNote !== 'ok' && shareNote !== 'not_own_store' && (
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
