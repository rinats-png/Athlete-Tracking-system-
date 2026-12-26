import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Gauge } from 'lucide-react'
import { useIsAdmin } from './useIsAdmin'

/**
 * Hinweisleiste über jeder Seite, nur für den Admin: der Weg ins Dashboard
 * soll nicht unter den Profileinstellungen versteckt sein.
 */
export function AdminBar() {
  const admin = useIsAdmin()
  const { pathname } = useLocation()
  if (!admin || pathname.startsWith('/admin')) return null
  return (
    <Link
      to="/admin/analytics"
      data-testid="admin-bar"
      className="mb-4 flex min-h-11 items-center justify-between gap-3 rounded-pill border border-glass-border bg-accent-quiet px-4 py-2 text-[13px]"
    >
      <span className="flex items-center gap-2">
        <Gauge size={16} aria-hidden />
        <span>
          <span className="font-medium">Admin</span> · Nutzungsstatistik öffnen
        </span>
      </span>
      <ArrowRight size={14} aria-hidden />
    </Link>
  )
}
