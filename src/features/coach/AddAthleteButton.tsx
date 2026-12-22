import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useAppData } from '@/lib/store/AppDataProvider'

/** Sichtbarer Weg zur neuen Person: anlegen und gleich ins Profil, wo der Name steht. */
export function AddAthleteButton({ className }: { className?: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { addAthlete } = useAppData()
  return (
    <Button
      variant="primary"
      size="md"
      className={className}
      data-testid="coach-add-athlete"
      onClick={() => {
        addAthlete('')
        navigate('/profil')
      }}
    >
      <Plus size={16} aria-hidden />
      {t('coach.addAthlete')}
    </Button>
  )
}
