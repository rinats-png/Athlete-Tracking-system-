import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { useLocale } from '@/features/shared/useLocale'
import { formatDate } from '@/lib/format'
import { useAppData } from '@/lib/store/AppDataProvider'
import { selfCandidates } from '@/lib/supabase/healthSelf'
import { chooseSelf } from '@/lib/supabase/sync'

const NOBODY = ' '

/**
 * «Welcher Eintrag im Team bist du?», solange es nicht belegt ist (`healthSelf.ts`). Vorausgewählt ist nichts, und es steht
 * auch nirgends eine Vermutung: Die Antwort legt fest, wem Befunde und Widerrufe gehören, und gilt danach auf jedem Gerät.
 */
export function SelfQuestion({ busy, answered }: { busy: boolean; answered: () => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const name = useId()
  const { store } = useAppData()
  const [chosen, setChosen] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)

  const send = async () => {
    setSending(true)
    setFailed(false)
    const done = await chooseSelf(chosen === NOBODY ? null : chosen).catch(() => false)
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
