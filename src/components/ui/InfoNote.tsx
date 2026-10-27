import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Sheet, SheetText } from './Sheet'

/**
 * Erklärung eine Ebene tiefer (ruhiges Design): ein kleines ⓘ öffnet ein
 * Blatt von unten mit dem Text. Der Bildschirm bleibt dabei ruhig; der
 * Hinweis selbst geht nicht verloren. Das ⓘ sagt über `aria-expanded`, ob
 * das Blatt offen ist.
 */
export function InfoNote({ text, className, testId, title }: { text: string; className?: string; testId?: string; title?: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <span className={cn('block', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t('look.info')}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOpen(true)
        }}
        data-testid={testId}
        className={cn('-mx-3 inline-flex size-11 items-center justify-center rounded-pill', open ? 'text-accent-text' : 'text-ink-muted')}
      >
        <Info size={16} aria-hidden />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title ?? t('sheet.infoTitle')} testId="info-sheet">
        <SheetText>
          <p>{text}</p>
        </SheetText>
      </Sheet>
    </span>
  )
}
