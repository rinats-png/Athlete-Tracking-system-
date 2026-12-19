import { cn } from '@/lib/utils'

/**
 * Bild- und Wortmarke für die Flächen vor der App (Anmeldung, Sequenz,
 * Bestandswahl). Dieselbe autorisierte Marke wie im Kopf der App
 * (`AppHeader` → Wordmark, `landing/public/favicon.svg`): Messkurve in der
 * kontinuierlich gerundeten Kachel, Wortmarke gesperrt — in beiden Modi
 * gleich, nur Kontrast über die Farbrollen (docs/redesign.md «Logo»).
 */
export function BrandMark({ size = 30, className, label = true }: { size?: number; className?: string; label?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
        <rect width="32" height="32" rx="9" fill="var(--k-ink, #0F172A)" />
        <path d="M5 21h4l4-11 4 16 4-13 2 8h4" fill="none" stroke="var(--k-mark, #7FE5B5)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label && (
        <span className="font-semibold tracking-[0.2em] text-ink" style={{ fontSize: Math.round(size * 0.63) }}>
          KYDON
        </span>
      )}
    </span>
  )
}
