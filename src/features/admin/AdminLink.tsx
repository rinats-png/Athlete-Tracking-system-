import { Link } from 'react-router-dom'
import { ArrowRight, Gauge } from 'lucide-react'
import { useIsAdmin } from './useIsAdmin'

/**
 * Der Weg zum Dashboard — sichtbar nur für den Admin.
 *
 * Die Frage stellt die Datenbank (is_analytics_admin), nicht diese Datei.
 * Für alle anderen erscheint hier nichts; und selbst wer den Link von Hand
 * aufruft, bekommt keine Daten, weil jede Auswertung serverseitig prüft.
 */
export function AdminLink() {
  const admin = useIsAdmin()
  if (!admin) return null
  return (
    <Link
      to="/admin/analytics"
      data-testid="admin-link"
      className="flex min-h-14 items-center justify-between gap-3 rounded-[var(--radius-md)] border border-glass-border bg-surface-raised px-4 py-3 shadow-[inset_0_1px_0_var(--glass-edge)] hover:bg-accent-quiet"
    >
      <span className="flex items-center gap-3">
        <Gauge size={18} className="text-ink-muted" aria-hidden />
        <span>
          <span className="block text-[14px] font-medium">Nutzungsstatistik</span>
          <span className="block text-[12px] text-ink-secondary">Admin · Funnels, Wiederkehr, Ereignisse</span>
        </span>
      </span>
      <ArrowRight size={16} className="text-ink-muted" aria-hidden />
    </Link>
  )
}
