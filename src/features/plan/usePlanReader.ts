import { ageAt } from '@/domain/age'
import { useTranslation } from 'react-i18next'
import { useAppData } from '@/lib/store/AppDataProvider'
import { newId } from '@/lib/store/localStore'
import { planMode } from '@/domain/planMode'
import { familyOfDiscipline } from '@/domain/trainingPlan'
import { importPlan, planFileLibrary, type ImportResult } from '@/domain/planFile'
import { localDay } from '@/domain/diary'
import { toAppLocale } from '@/i18n/locales'

/**
 * Liest eine Plandatei, Vorlage oder Zuweisung für die angemeldete Person.
 * Stützt sie sich auf einen Bibliotheksplan, wird der erst von diesem Gerät
 * geladen (nachgeladen, nicht im Startpaket): gegen ihn prüft der Import.
 */
export function usePlanReader() {
  const { data } = useAppData()
  const { i18n } = useTranslation()
  return async (text: string, assignmentId?: string): Promise<ImportResult> => {
    const planId = planFileLibrary(text)
    const library = planId ? await import('@/features/library/useLibrary').then((m) => m.libraryForImport(toAppLocale(i18n.language), planId)).catch(() => null) : null
    const profile = data.profile
    return importPlan(text, {
      newId,
      now: new Date().toISOString(),
      startDay: localDay(),
      disciplineId: profile.disciplineId,
      family: familyOfDiscipline(profile.disciplineId),
      trainingAgeYears: profile.trainingAgeYears,
      ageYears: ageAt(profile.birthDate, localDay()),
      mode: planMode(import.meta.env?.VITE_TRAINING_PLAN),
      assignmentId,
      library,
    })
  }
}
