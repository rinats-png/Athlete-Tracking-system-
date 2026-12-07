import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Check, FileImage, Upload } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Sheet } from '@/components/ui/Sheet'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLibrary } from '@/features/library/useLibrary'
import { planMode } from '@/domain/planMode'
import { LEGACY_TO_REGISTRY } from '@/data/library/legacyExerciseMap'
import { toAppLocale } from '@/i18n/locales'
import { reviewWorkoutBoard, workoutBoardRows, WORKOUT_BOARD_LIMITS, type BoardRow } from '@/domain/workoutBoard'
import { useAppData } from '@/lib/store/AppDataProvider'
import { openWorkoutBoardFile, type BoardFileIssue } from '@/lib/workoutBoardFile'
import { boardOcrAvailable, recognizeBoardImage, type BoardOcrResult } from '@/lib/workoutBoardOcr'

const field = 'block min-h-11 w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-base text-ink'

interface Attachment {
  name: string
  kind: 'text' | 'pdf' | 'image'
  image?: File
}

export function WorkoutImportScreen() {
  const { activeAthleteId } = useAppData()
  return <WorkoutImportBody key={activeAthleteId} />
}

function WorkoutImportBody() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const enabled = planMode(import.meta.env?.VITE_TRAINING_PLAN) !== 'off'
  const { exercises, exerciseError } = useLibrary(enabled)
  const [title, setTitle] = useState('')
  const [source, setSource] = useState('')
  const [sourceOrigin, setSourceOrigin] = useState<'manual' | 'attachment'>('manual')
  const [rows, setRows] = useState<BoardRow[] | null>(null)
  const [attachment, setAttachment] = useState<Attachment | null>(null)
  const [fileIssue, setFileIssue] = useState<BoardFileIssue | null>(null)
  const [sourceIssue, setSourceIssue] = useState(false)
  const [pending, setPending] = useState<'file' | 'ocr' | null>(null)
  const [extracted, setExtracted] = useState<{ kind: 'ocr' | 'file'; text: string } | null>(null)
  const [ocrIssue, setOcrIssue] = useState<Exclude<BoardOcrResult['kind'], 'text'> | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [previewReady, setPreviewReady] = useState(false)
  const [imageExpanded, setImageExpanded] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const latestRead = useRef(0)
  const ocrController = useRef<AbortController | null>(null)
  const previewImage = useRef<HTMLImageElement>(null)
  const reviewHeading = useRef<HTMLHeadingElement>(null)
  const strength = t('workoutBoard.strength')
  const review = useMemo(() => rows ? reviewWorkoutBoard(title, rows, exercises ?? [], strength) : null, [title, rows, exercises, strength])
  const locale = toAppLocale(i18n.language)
  const format = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const hasRows = rows != null
  const squat = exercises?.find(({ id }) => id === LEGACY_TO_REGISTRY.back_squat)?.name
  const pullUp = exercises?.find(({ id }) => id === LEGACY_TO_REGISTRY.pull_up)?.name

  useEffect(() => {
    if (!attachment?.image) {
      setImageUrl(null)
      return
    }
    const url = URL.createObjectURL(attachment.image)
    setImageUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [attachment])
  useEffect(() => {
    if (hasRows) reviewHeading.current?.focus()
  }, [hasRows])
  useEffect(() => () => {
    latestRead.current++
    ocrController.current?.abort()
  }, [])

  if (!enabled) return <EmptyState title={t('plan.title')} body={t('plan.off')} />

  function changeSource(value: string, origin = sourceOrigin) {
    setSource(value)
    setSourceOrigin(value.trim() ? origin : 'manual')
    setRows(null)
    setSourceIssue(false)
    setConfirmed(false)
  }

  function stopReading() {
    latestRead.current++
    ocrController.current?.abort()
    ocrController.current = null
    setPending(null)
  }

  function removeFile() {
    stopReading()
    setAttachment(null)
    setFileIssue(null)
    setPreviewReady(false)
    setImageExpanded(false)
    setExtracted(null)
    setOcrIssue(null)
    setConfirmed(false)
    if (sourceOrigin === 'attachment') changeSource('')
  }

  async function openFile(file: File) {
    stopReading()
    const current = latestRead.current
    setPending('file')
    setFileIssue(null)
    setConfirmed(false)
    const result = await openWorkoutBoardFile(file)
    if (current !== latestRead.current) return
    setPending(null)
    if (result.kind === 'issue') {
      setFileIssue(result.issue)
      return
    }
    setImageExpanded(false)
    setImageUrl(null)
    setPreviewReady(false)
    setExtracted(null)
    setOcrIssue(null)
    setAttachment({ kind: result.kind, name: file.name.slice(0, 255), ...(result.kind === 'image' ? { image: file } : {}) })
    if (result.kind === 'image') {
      if (sourceOrigin === 'attachment') changeSource('')
    } else if (sourceOrigin === 'manual' && source.trim()) {
      setExtracted({ kind: 'file', text: result.text })
    } else {
      changeSource(result.text, 'attachment')
    }
  }

  async function recognizePhoto() {
    const image = previewImage.current
    if (!image || pending) return
    const current = ++latestRead.current
    const controller = new AbortController()
    ocrController.current = controller
    setPending('ocr')
    setOcrIssue(null)
    setExtracted(null)
    setConfirmed(false)
    const result = await recognizeBoardImage(image, controller.signal)
    if (current !== latestRead.current) return
    ocrController.current = null
    setPending(null)
    if (result.kind === 'text') setExtracted({ kind: 'ocr', text: result.text })
    else setOcrIssue(result.kind)
  }

  const updateRow = (line: number, patch: Partial<BoardRow>) => {
    setConfirmed(false)
    setRows((current) => current?.map((row) => row.line === line ? { ...row, ...patch } : row) ?? null)
  }

  const createReview = () => {
    const next = workoutBoardRows(source)
    setSourceIssue(next == null)
    setConfirmed(false)
    setRows(next)
  }

  return (
    <div className="space-y-5" data-testid="workout-board-import">
      <ScreenHeader eyebrow={t('plan.title')} title={t('workoutBoard.open')} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <Panel>
          <PanelHeader title={t('workoutBoard.sourceTitle')} subtitle={t('workoutBoard.private')} />
          <div className="space-y-4 p-4 pt-2">
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">{t('workoutBoard.title')}</span>
              <input className={field} data-testid="workout-board-title" required maxLength={60} value={title} onChange={(event) => { setTitle(event.target.value); setConfirmed(false) }} />
            </label>
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-pill border border-line-strong px-4 text-sm font-medium focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus)]">
              <Upload size={16} aria-hidden />
              {t('workoutBoard.file')}
              <input type="file" className="sr-only" data-testid="workout-board-file" accept=".txt,.pdf,.png,.jpeg,.jpg,text/plain,application/pdf,image/png,image/jpeg"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.currentTarget.value = ''
                  if (file) void openFile(file)
                }} />
            </label>
            {pending && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p role="status" className="text-sm text-ink-secondary">{t(pending === 'ocr' ? 'workoutBoard.ocrLoading' : 'workoutBoard.loading')}</p>
                <Button type="button" size="sm" onClick={stopReading}>{t('actions.cancel')}</Button>
              </div>
            )}
            {fileIssue && <p role="alert" className="text-sm text-warning" data-testid="workout-board-file-error">{t(`workoutBoard.${fileIssue}`)}</p>}
            {attachment && (
              <div className="space-y-2 rounded-md bg-surface-sunken p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 break-all text-sm font-medium">{attachment.name}</p>
                  <Button type="button" size="sm" variant="ghost" onClick={removeFile}>{t('workoutBoard.removeFile')}</Button>
                </div>
                {attachment.kind === 'image' && imageUrl && (
                  <figure>
                    <img ref={previewImage} className="max-h-80 w-full rounded-md object-contain" src={imageUrl} alt={t('workoutBoard.photoAlt')} decoding="async" data-testid="workout-board-image"
                      onLoad={() => setPreviewReady(true)} onError={() => { removeFile(); setFileIssue('imageInvalid') }} />
                    <figcaption className="mt-2 text-sm text-ink-secondary">{t(boardOcrAvailable() ? 'workoutBoard.photoHint' : 'workoutBoard.ocrUnavailable')}</figcaption>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="ghost" onClick={() => setImageExpanded(true)}>{t('workoutBoard.photoExpand')}</Button>
                      {boardOcrAvailable() && <Button type="button" size="sm" data-testid="workout-board-ocr" onClick={() => void recognizePhoto()} disabled={pending != null || !previewReady}>{t('workoutBoard.ocrStart')}</Button>}
                    </div>
                    <Sheet open={imageExpanded} onClose={() => setImageExpanded(false)} title={t('workoutBoard.photoAlt')} testId="workout-board-photo-preview" className="max-w-3xl">
                      <div tabIndex={0} role="region" aria-label={t('workoutBoard.photoExpand')} className="max-h-[60dvh] overflow-auto">
                        <img src={imageUrl} alt={t('workoutBoard.photoAlt')} decoding="async" className="h-auto max-w-none" />
                      </div>
                    </Sheet>
                  </figure>
                )}
                {attachment.kind === 'pdf' && sourceOrigin === 'attachment' && <p className="text-sm text-ink-secondary">{t('workoutBoard.pdfExtracted')}</p>}
                {ocrIssue && <p className="text-sm text-warning" role="status" data-testid="workout-board-ocr-error">{t(`workoutBoard.${ocrIssue}`)}</p>}
                {extracted && (
                  <div className="space-y-2 border-t border-line pt-3" data-testid="workout-board-extraction">
                    <p role="status" className="text-sm font-semibold">{t(extracted.kind === 'ocr' ? 'workoutBoard.ocrReview' : 'workoutBoard.fileReview')}</p>
                    <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-sm text-ink-secondary">{extracted.text}</pre>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" disabled={pending != null} onClick={() => { changeSource(extracted.text, 'attachment'); setExtracted(null) }}>{t('workoutBoard.useExtracted')}</Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setExtracted(null)}>{t('actions.cancel')}</Button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold">{t('workoutBoard.text')}</span>
              <textarea rows={7} data-testid="workout-board-text" className={field} value={source} disabled={pending != null} maxLength={WORKOUT_BOARD_LIMITS.characters + 1}
                aria-describedby="workout-board-example" onChange={(event) => changeSource(event.target.value)} />
            </label>
            <div id="workout-board-example" className="space-y-1 text-sm text-ink-secondary">
              <p>{t('workoutBoard.example')}</p>
              <p className="readout break-words">{squat && <>{squat} | 3 × 5 | 100 lb<br /></>}EMOM 8 min{pullUp && <><br />5 {pullUp}</>}</p>
            </div>
            {sourceIssue && <p role="alert" className="text-sm text-warning">{t('workoutBoard.sourceLimit')}</p>}
            <Button type="button" variant="primary" data-testid="workout-board-review" disabled={!source.trim() || pending != null} onClick={createReview}>
              {t('workoutBoard.review')}
            </Button>
          </div>
        </Panel>

        <Panel>
          <div className="space-y-4 p-4">
            <h2 tabIndex={-1} ref={reviewHeading} className="text-lg font-semibold">{t('workoutBoard.reviewTitle')}</h2>
            <p className="text-sm text-ink-secondary">{t('workoutBoard.reviewHint')}</p>
            {!rows && (
              <p className="flex items-start gap-2 text-sm text-ink-secondary">
                <FileImage size={18} className="mt-0.5 shrink-0" aria-hidden />
                {t('workoutBoard.waiting')}
              </p>
            )}
            {rows && !exercises && <p role="status" className="text-sm text-ink-secondary">{t(exerciseError ? 'workoutBoard.catalogUnavailable' : 'lib.loading')}</p>}
            {rows && (
              <ol className="divide-y divide-line border-y border-line">
                {rows.map((row) => {
                  const check = review?.entries.find(({ line }) => line === row.line)
                  return (
                    <li key={row.line} className="space-y-2 py-4" data-testid={`workout-board-line-${row.line}`}>
                      <p className="text-sm font-semibold">{t('workoutBoard.line', { n: row.line })}</p>
                      <p className="whitespace-pre-wrap break-words text-sm text-ink-secondary"><span className="sr-only">{t('workoutBoard.original')} </span>{row.source}</p>
                      {!row.excluded && (
                        <>
                          <label className="block space-y-1">
                            <span className="text-sm">{t('workoutBoard.correction')}</span>
                            <input className={field} value={row.input} maxLength={WORKOUT_BOARD_LIMITS.lineLength} aria-invalid={Boolean(check?.issue) || undefined}
                              aria-describedby={check?.issue ? `workout-board-issue-${row.line}` : undefined}
                              onChange={(event) => updateRow(row.line, { input: event.target.value, exerciseId: undefined })} />
                          </label>
                          {check?.exercise && exercises && (
                            <label className="block space-y-1">
                              <span className="text-sm">{t('workoutBoard.exerciseChoice')}</span>
                              <select className={field} value={row.exerciseId ?? check.pick?.exerciseId ?? ''} onChange={(event) => updateRow(row.line, { exerciseId: event.target.value || undefined })}>
                                <option value="">{t('workoutBoard.chooseExercise')}</option>
                                {exercises.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
                              </select>
                            </label>
                          )}
                          {check?.issue && <p id={`workout-board-issue-${row.line}`} className="text-sm text-warning" role="status">{t(`workoutBoard.issue.${check.issue}`)}</p>}
                          {check?.pick && !check.issue && (
                            <p className="flex flex-wrap items-center gap-1.5 text-sm text-ink-secondary" data-testid="workout-board-normalized">
                              <Check size={16} aria-hidden />
                              <span>{check.pick.name} · {check.pick.sets} × {check.pick.reps}</span>
                              <span>· {check.pick.weightKg == null ? t('workoutBoard.noLoad') : `${format.format(check.pick.weightKg)} kg`}</span>
                              {check.pick.restS != null && <span>· {t('lib.restS', { s: check.pick.restS })}</span>}
                            </p>
                          )}
                          {check?.block && !check.issue && (
                            <p className="flex flex-wrap items-center gap-1.5 text-sm text-ink-secondary">
                              <Check size={16} aria-hidden />
                              {t(`workoutBoard.blocks.${check.block.kind}`)} · {check.block.name}
                              {check.block.kind === 'clock' && check.block.spec.workS > 0 && (
                                <span>· {check.block.spec.rounds} × {format.format(check.block.spec.workS)} s
                                  {check.block.spec.restS > 0 && <> / {format.format(check.block.spec.restS)} s</>}
                                </span>
                              )}
                              {check.block.kind === 'run' && check.block.targetM != null && <span>· {format.format(check.block.targetM)} m</span>}
                              {check.block.kind === 'run' && check.block.targetMin != null && <span>· {format.format(check.block.targetMin)} min</span>}
                            </p>
                          )}
                        </>
                      )}
                      <label className="inline-flex min-h-11 items-center gap-2 text-sm">
                        <input type="checkbox" className="size-5 accent-accent" checked={row.excluded} onChange={(event) => updateRow(row.line, { excluded: event.target.checked })} />
                        {t('workoutBoard.skip')}
                      </label>
                    </li>
                  )
                })}
              </ol>
            )}
            {review?.limited && <p className="text-sm text-warning" role="status">{t('workoutBoard.routineLimit')}</p>}
            {review?.draft && (
              <label className="flex min-h-11 items-start gap-3 rounded-md bg-surface-sunken p-3 text-sm">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-accent" checked={confirmed} disabled={pending != null} data-testid="workout-board-confirm" onChange={(event) => setConfirmed(event.target.checked)} />
                <span>{t('workoutBoard.confirm')}</span>
              </label>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button asChild variant="ghost"><Link to="/plan/frei/neu">{t('workoutBoard.back')}</Link></Button>
              <Button type="button" variant="primary" data-testid="workout-board-apply" disabled={pending != null || !confirmed || !review?.draft}
                onClick={() => { if (!pending && confirmed && review?.draft) navigate('/plan/frei/neu', { state: { routineDraft: review.draft } }) }}>
                {t('workoutBoard.apply')} <ArrowRight size={16} aria-hidden />
              </Button>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  )
}
