import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Moon, Pencil, Scale } from 'lucide-react'
import { ScaleCard } from '@/features/shared/ScaleCard'
import { useLocale } from '@/features/shared/useLocale'
import { formatNumber } from '@/lib/format'
import { useTranslation } from 'react-i18next'
import { Sheet } from '@/components/ui/Sheet'
import { cn } from '@/lib/utils'
import { useAppData } from '@/lib/store/AppDataProvider'
import { checkinsOf, CHECKIN_FIELDS, type CheckinField } from '@/domain/checkin'
import { entryOn, localDay } from '@/domain/diary'
import { checkinShareEnabled } from '@/lib/checkinShare'
import { draftPerson, inputDraftKey, readInputDraft, writeInputDraft } from '@/features/tests/runDraft'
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
export function CheckInPanel({ className, autoOpen = false, screen = false }: { className?: string; autoOpen?: boolean; /** Eigener Bildschirm (Entwurf 055): Skalen offen, Antippen führt in dasselbe Blatt. */ screen?: boolean }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { diary, saveDiaryEntry, shareCheckins, setShareCheckins, activeAthleteId, gone } = useAppData()
  const day = localDay()
  const saved = entryOn(diary, day)
  const stored = { energy: saved?.energy ?? null, soreness: saved?.soreness ?? null, stress: saved?.stress ?? null }
  // Begonnene Antworten überleben das Neuladen. `base` ist der Stand, auf dem
  // sie begonnen wurden: hat er sich geändert, wird nichts gemischt.
  const draftKey = inputDraftKey('checkin', draftPerson(gone, activeAthleteId), day)
  const base = JSON.stringify(stored)
  const readDraft = () => {
    const draft = readInputDraft<{ base: string; values: Record<CheckinField, number | null>; step: number }>(draftKey)
    return draft?.base === base ? draft : null
  }
  const [initial] = useState(readDraft)
  const [restored, setRestored] = useState(initial != null)
  const [values, setValues] = useState<Record<CheckinField, number | null>>(initial?.values ?? stored)
  const [open, setOpen] = useState(autoOpen)
  const [step, setStep] = useState(initial?.step ?? 0)
  const keep = (next: Record<CheckinField, number | null>, at: number) => {
    setValues(next)
    setStep(at)
    writeInputDraft(draftKey, { base, values: next, step: at })
  }
  const [done, setDone] = useState(false)
  const [shareNote, setShareNote] = useState<ShareResult | null>(null)
  const any = CHECKIN_FIELDS.some((f) => values[f] != null)
  const savedAny = CHECKIN_FIELDS.some((f) => saved?.[f] != null)

  useEffect(() => {
    // Ein anderer Tag oder ein anderer Athlet: die Anzeige folgt dem Bestand.
    setValues(readDraft()?.values ?? stored)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved?.energy, saved?.soreness, saved?.stress, day, activeAthleteId])

  const save = async () => {
    saveDiaryEntry(day, { energy: values.energy, soreness: values.soreness, stress: values.stress })
    setDone(true)
    writeInputDraft(draftKey, null)
    setRestored(false)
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

  const openAt = (at: number, pick?: number) => {
    const draft = readDraft()
    if (pick != null) keep({ ...(draft?.values ?? stored), [CHECKIN_FIELDS[at]]: pick }, at)
    else setStep(draft?.step ?? 0)
    setDone(false)
    setOpen(true)
  }
  const scale = (f: CheckinField) => <ScaleCard key={f} label={t(`checkin.field.${f}`)} value={saved?.[f] ?? null} onPick={(n) => openAt(CHECKIN_FIELDS.indexOf(f), n)} />
  const tile = (label: string, value: number | null | undefined, unit: string, Icon: typeof Moon) => (
    <Link to="/tagebuch" className="panel block min-w-0 px-4 py-3">
      <span className="k-small block">{label}</span>
      <span className="mt-1.5 flex items-center justify-between gap-2">
        <span className="text-[16px] font-bold tabular-nums">{value == null ? '–' : `${formatNumber(value, locale, value % 1 === 0 ? 0 : 1)} ${unit}`}</span>
        <Icon size={17} aria-hidden className="shrink-0" />
      </span>
    </Link>
  )

  return (
    <>
      {screen ? (
        <div className={cn('space-y-3', className)} data-testid="checkin-row">
          {scale('energy')}
          <div className="grid grid-cols-2 gap-3">
            {tile(t('diary.fields.sleepHours'), saved?.sleepHours, 'h', Moon)}
            {tile(t('diary.fields.weightKg'), saved?.weightKg, 'kg', Scale)}
          </div>
          {scale('soreness')}
          {scale('stress')}
          <button type="button" onClick={() => openAt(0)} data-testid="checkin-open" className="k-action flex min-h-12 w-full items-center justify-center gap-2.5 rounded-pill px-4 text-[14px] font-bold">
            {savedAny ? t('v17.tb.editEntry') : t('checkin.open')}
            <Pencil size={17} aria-hidden />
          </button>
        </div>
      ) : (
      <div className={cn('panel flex min-h-16 items-center gap-3 px-4 py-3', className)} data-testid="checkin-row">
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-bold tracking-[-0.015em]">{t('checkin.screenTitle')}</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-ink-secondary">{savedAny ? summary : t('checkin.rowSub')}</span>
        </span>
        <button type="button" onClick={() => { setStep(readDraft()?.step ?? 0); setDone(false); setOpen(true) }} data-testid="checkin-open" className="min-h-11 rounded-pill border border-line bg-surface-raised px-4 text-[14px] font-semibold">
          {savedAny ? t('checkin.edit') : t('checkin.open')}
        </button>
      </div>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title={done ? t('checkin.saved') : undefined} label={t('checkin.screenTitle')} testId="checkin-panel">
        {!done ? (
          <div>
            {restored && (
              <p role="status" className="mb-3 rounded-[14px] bg-[var(--k-tone-note)] px-3 py-2 text-[13px] text-[color:var(--k-tone-note-ink)]" data-testid="checkin-restored">
                {t('entryDraft.restored')}
              </p>
            )}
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
                  onClick={() => keep({ ...values, [field]: n }, step)}
                  className={cn('grid size-14 place-items-center rounded-full text-[19px] font-semibold', values[field] === n ? 'k-action !p-0' : 'border border-line bg-surface-raised')}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-[12px] text-ink-secondary"><span>{t('checkin.scale.low')}</span><span>{t('checkin.scale.high')}</span></div>
            <p className="mt-5 text-center text-[12px] text-ink-muted">{t('checkin.note')}</p>
            <div className="mt-4 flex gap-2">
              {step > 0 && <button type="button" onClick={() => keep(values, step - 1)} data-testid="checkin-back" className="min-h-14 rounded-pill border border-line bg-surface-raised px-5 text-[15px] font-semibold">{t('checkin.back')}</button>}
              {last ? (
                <button type="button" onClick={() => void save()} disabled={!any} data-testid="checkin-save" className="min-h-14 flex-1 k-action text-[16px] font-semibold disabled:opacity-45">{t('checkin.save')}</button>
              ) : (
                <button type="button" onClick={() => keep(values, step + 1)} data-testid="checkin-next" className="min-h-14 flex-1 k-action text-[16px] font-semibold">{t('checkin.next')}</button>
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
                <p className="mt-1 text-[13px] leading-snug text-ink-secondary">{t('checkin.share.hint')}</p>
                {shareNote && shareNote !== 'ok' && (
                  <p role="status" className="mt-1 text-[12.5px] text-ink-secondary" data-testid="checkin-share-note">
                    {t(`checkin.share.note.${shareNote}`)}
                  </p>
                )}
              </div>
            )}
            <div className="mt-4 flex items-center gap-3">
              <button type="button" onClick={() => setOpen(false)} data-testid="checkin-done" className="min-h-14 flex-1 k-action text-[16px] font-semibold">{t('checkin.done')}</button>
              <Link to="/tagebuch" className="inline-flex min-h-11 items-center px-2 text-[14px] text-accent-text underline underline-offset-2">{t('checkin.diary')}</Link>
            </div>
          </div>
        )}
      </Sheet>
    </>
  )
}
