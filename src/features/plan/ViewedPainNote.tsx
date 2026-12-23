import { useTranslation } from 'react-i18next'

/**
 * Beschwerden, die bei einer verlassenen Einheit angekreuzt sind
 * (Betreiberentscheidung 23.12., D 32): KYDON übernimmt sie nicht in die
 * gezeigte Einheit, sagt das hier und bietet an, sie gleich festzuhalten.
 */
export function ViewedPainNote({ titles, kept, onKeep }: { titles: string[]; kept: boolean; onKeep?: () => void }) {
  const { t } = useTranslation()
  if (titles.length === 0 && !kept) return null
  return (
    <div role="status" className="mb-4 rounded-2xl border border-line bg-surface px-4 py-3 text-[13px]">
      {titles.length > 0 ? (
        <div data-testid="player-viewed-pain">
          <p className="break-words">{t('player.viewedPain', { title: titles.join(', ') })}</p>
          {onKeep && (
            <button type="button" data-testid="player-viewed-pain-keep" onClick={onKeep} className="mt-1 inline-flex min-h-11 items-center text-accent-text underline underline-offset-2">
              {t('player.viewedPainKeep')}
            </button>
          )}
        </div>
      ) : (
        <p data-testid="player-viewed-pain-kept">{t('player.viewedPainKept')}</p>
      )}
    </div>
  )
}
