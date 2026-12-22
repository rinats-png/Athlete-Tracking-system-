import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useBoth } from '@/features/auth/useBoth'
import { isOwnProfile } from '@/domain/athleteName'
import type { Area } from '@/domain/accountAreas'
import { useAppData } from '@/lib/store/AppDataProvider'

/**
 * «Beides»: zwischen Athleten- und Trainerbereich wechseln.
 *
 * `show` steuert nur die Anzeige. Die Wache läuft auf jedem Bildschirm: der
 * Athletenbereich zeigt nie jemand anderen als das eigene Profil.
 */
export function AreaSwitch({ show }: { show: boolean }) {
  const { t } = useTranslation()
  const both = useBoth()
  const { mode, role, athletes, activeAthleteId, switchArea } = useAppData()
  const active = athletes.find((a) => a.id === activeAthleteId)
  const enabled = both && mode !== 'demo'
  const foreign = enabled && role === 'solo' && active != null && !isOwnProfile(active)

  useEffect(() => {
    if (foreign) switchArea('athlete')
  }, [foreign, switchArea])

  if (!enabled || !show) return null
  return (
    <SegmentedControl<Area>
      className="mb-4"
      label={t('auth.area.label')}
      value={role === 'coach' ? 'coach' : 'athlete'}
      onChange={switchArea}
      options={[
        { value: 'athlete', label: t('auth.area.athlete') },
        { value: 'coach', label: t('auth.area.coach') },
      ]}
    />
  )
}
