import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { ReportMapping } from '@/features/shared/ReportMapping'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { selfCandidates } from '@/lib/supabase/healthSelf'
import { teamPool } from '@/lib/supabase/healthRowId'
import { readSyncState } from '@/lib/supabase/syncState'
import { chooseSelf, disputeSelf } from '@/lib/supabase/sync'

const NOBODY = ' '

/**
 * «Welcher Eintrag im Team bist du?», solange es nicht belegt ist (`healthSelf.ts`). Vorausgewählt ist nichts, und es steht
 * auch nirgends eine Vermutung: Die Antwort legt fest, wem Befunde und Widerrufe gehören. Wer sie später bestreitet, meldet es (`SelfStands`).
 */
export function SelfQuestion({ busy, answered }: { busy: boolean; answered: () => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const name = useId()
  const { store, syncTarget } = useAppData()
  const [chosen, setChosen] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)

  const send = async () => {
    setSending(true)
    setFailed(false)
    const done = await chooseSelf(syncTarget, chosen === NOBODY ? null : chosen).catch(() => false)
    setSending(false)
    setFailed(!done)
    if (done) answered()
  }
  const options = [
    ...selfCandidates(store.athletes).map((a) => ({ id: a.id, text: `${a.name} · ${t('health.self.since', { date: formatDate(a.createdAt, locale) })}` })),
    { id: NOBODY, text: t('health.self.nobody') },
  ]
  return (
    <fieldset className="space-y-2 border border-line p-3" data-testid="health-self-question">
      <legend className="px-1 text-[12px] font-medium text-ink">{t('health.self.title')}</legend>
      <p className="text-[12px] text-ink-muted">{t('health.self.body')}</p>
      {options.map((o) => (
        <label key={o.id} className="flex min-h-11 items-center gap-2 text-[13px] text-ink">
          <input type="radio" name={name} checked={chosen === o.id} onChange={() => setChosen(o.id)} />
          {o.text}
        </label>
      ))}
      {failed && <p role="alert" className="text-[12px] text-ink">{t('health.self.failed')}</p>}
      <Button type="button" size="sm" disabled={busy || sending || !options.some((o) => o.id === chosen)} onClick={() => void send()}>
        {t('health.self.confirm')}
      </Button>
    </fieldset>
  )
}

/**
 * Als wer man im Team geführt wird, und der Weg, das zu bestreiten. Danach ruht der Abgleich der Gesundheitsdaten; berichtigen kann es
 * nur der Betreiber nach seiner Prüfung. Den eigenen Einwand kann man zurücknehmen.
 */
export function SelfStands({ busy, changed }: { busy: boolean; changed: () => void }) {
  const { t } = useTranslation()
  const { store, syncTarget } = useAppData()
  const [failed, setFailed] = useState(false)
  if (!teamPool()) return null
  const { self, selfWrong } = readSyncState()
  const person = self ? store.athletes.find((a) => a.id === self) : undefined
  const run = (work: Promise<boolean>) => {
    setFailed(false)
    void work.catch(() => false).then((done) => (done ? changed() : setFailed(true)))
  }
  return (
    <div className="space-y-2 border border-line p-3 text-[12px]" data-testid="health-self-stands">
      <p className="text-ink">{self ? t('health.self.is', { name: person?.name || '—' }) : t('health.self.isNobody')}</p>
      {selfWrong ? (
        <>
          <p role="status" className="border-l-2 border-warning bg-warning/10 px-3 py-2" data-testid="health-self-disputed">{t('health.self.disputed')}</p>
          <ReportMapping personUid={person?.uid ?? null} />
        </>
      ) : (
        <p className="text-ink-muted">{t('health.self.wrongHint')}</p>
      )}
      {failed && <p role="alert" className="text-ink">{t('syncAttention.held')}</p>}
      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => run(selfWrong ? chooseSelf(syncTarget, self) : disputeSelf())}>
        {t(selfWrong ? 'health.self.right' : 'health.self.wrong')}
      </Button>
    </div>
  )
}
