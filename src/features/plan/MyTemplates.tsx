import { resultDay } from '@/domain/diary'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { useAppData } from '@/lib/store/AppDataProvider'
import { deleteTemplate, deleteVersion, latestVersion } from '@/domain/planLibrary'
import { usePlanReader } from '@/features/plan/usePlanReader'
import { PlanSuspectNote } from '@/features/plan/PlanSuspectNote'

/** «Meine Vorlagen»: eigene Pläne mit Versionen. Verwenden legt einen Block an, nur ohne aktiven Block. */
export function MyTemplates() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { planTemplates, savePlanTemplates, trainingBlocks, saveTrainingBlock } = useAppData()
  const read = usePlanReader()
  const [picked, setPicked] = useState<Record<string, number>>({})
  const [message, setMessage] = useState<string | null>(null)
  const hasActive = trainingBlocks.some((b) => b.status === 'active')
  if (planTemplates.length === 0) return null

  const use = async (id: string) => {
    const tpl = planTemplates.find((x) => x.id === id)
    if (!tpl) return
    const version = tpl.versions.find((v) => v.version === (picked[id] ?? latestVersion(tpl).version)) ?? latestVersion(tpl)
    const r = await read(version.content)
    if (!r.ok) return setMessage(['newer', 'library', 'unreviewed', 'withheld'].includes(r.error) ? t(`file.err.${r.error}`) : t('lib.unreadable'))
    saveTrainingBlock({ ...r.block, name: tpl.name })
    navigate('/plan/block')
  }

  return (
    <Panel className="mb-4" data-testid="my-templates">
      <PanelHeader title={t('lib.mine')} note={t('lib.mineSub')} />
      <ul>
        {planTemplates.map((tpl) => {
          const current = picked[tpl.id] ?? latestVersion(tpl).version
          const content = (tpl.versions.find((v) => v.version === current) ?? latestVersion(tpl)).content
          return (
            <li key={tpl.id} className="border-t border-line px-4 py-3 first:border-t-0" data-testid={`my-template-${tpl.id}`}>
              <p className="font-display text-[15px] font-semibold">{tpl.name}</p>
              <p className="text-[12px] text-ink-secondary">{t('tpl.weeksTotal', { n: tpl.weeks })} · {t('lib.versionOf', { v: latestVersion(tpl).version })}</p>
              <PlanSuspectNote plan={content} testId={`my-template-suspect-${tpl.id}`} />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="text-[12px]">
                  <span className="sr-only">{t('lib.version')}</span>
                  <select value={current} onChange={(e) => setPicked((s) => ({ ...s, [tpl.id]: Number(e.target.value) }))} data-testid={`my-template-version-${tpl.id}`} className="min-h-11 rounded-md border border-line bg-surface px-2 text-[14px]">
                    {[...tpl.versions].reverse().map((v) => <option key={v.version} value={v.version}>{t('lib.versionLabel', { v: v.version, date: resultDay(v.savedAt) })}</option>)}
                  </select>
                </label>
                <button type="button" data-testid={`my-template-use-${tpl.id}`} disabled={hasActive} onClick={() => void use(tpl.id)} className="k-action min-h-11 px-5 text-[13px] font-semibold disabled:opacity-45">{t('lib.use')}</button>
                <button type="button" data-testid={`my-template-delete-version-${tpl.id}`} disabled={tpl.versions.length < 2} onClick={() => savePlanTemplates(deleteVersion(planTemplates, tpl.id, current))} className="min-h-11 px-3 text-[13px] text-accent-text underline underline-offset-2 disabled:opacity-40">{t('lib.deleteVersion')}</button>
                <button type="button" data-testid={`my-template-delete-${tpl.id}`} onClick={() => savePlanTemplates(deleteTemplate(planTemplates, tpl.id))} className="min-h-11 px-3 text-[13px] text-accent-text underline underline-offset-2">{t('lib.delete')}</button>
              </div>
            </li>
          )
        })}
      </ul>
      {hasActive && <p className="px-4 pb-3 text-[12px] text-ink-secondary">{t('lib.activeBlock')}</p>}
      {message && <p role="alert" className="px-4 pb-3 text-[13px] text-accent-text">{message}</p>}
    </Panel>
  )
}
