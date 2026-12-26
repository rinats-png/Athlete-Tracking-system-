import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Moon, Plus, Sun, Sunset, Trash2, Utensils } from 'lucide-react'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Button } from '@/components/ui/Button'
import { StatTile } from '@/components/ui/StatTile'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { DeepCard, MetricValue } from '@/components/ui/DeepCard'
import { Disclosure, IconTile, RowGroup, Stat } from '@/components/ui/Row'
import { dayLabel, DayArrows, WeekStrip } from '@/features/shared/DayStrip'
import { ScreenHeader } from '@/features/shared/ScreenHeader'
import { useLocale } from '@/features/shared/useLocale'
import { useAppData } from '@/lib/store/AppDataProvider'
import { isKnownAdult } from '@/domain/minor'
import { ageAt } from '@/domain/age'
import { entryOn, localDay, rollingMean } from '@/domain/diary'
import { bmrMifflin, dayMacros, itemMacros, mealMacros, meanIntake, microCoverage, OBSERVED_WINDOW_DAYS, observedTdee, observedTdeeMetric, PAL_LEVELS, tdeeFromBmr, type Pal } from '@/domain/nutrition'
import { newId } from '@/lib/store/localStore'
import type { StoredMeal, StoredMealItem } from '@/lib/store/localStore'
import { ageFromBirthDate, formatNumber } from '@/lib/format'
import { FoodSearch } from './FoodSearch'
import { FuelingPanels } from './FuelingPanels'
import { CoachSegments } from '@/features/insights/CoachSegments'
import { MetricMeta } from '@/features/shared/MetricMeta'

const SLOTS: StoredMeal['slot'][] = ['breakfast', 'lunch', 'dinner', 'snack', 'pre', 'intra', 'post']

const SLOT_ICONS = { breakfast: Sun, lunch: Utensils, dinner: Sunset, snack: Utensils, pre: Utensils, intra: Utensils, post: Moon }

/**
 * Ernährung — Schicht S4 (docs/ausbau.md).
 *
 * Ein Tag pro Bildschirm, Mahlzeiten als Karten, Lebensmittel als Zeilen
 * mit Gramm und Energie. Darüber die Tagessumme mit dem Makrobalken.
 *
 * DIE REFERENZ IST KEIN ZIEL. Unten steht der Grundumsatz nach Mifflin-St
 * Jeor mit Quelle und Vorbehalt, der Gesamtumsatz mit dem PAL als
 * Selbstauskunft — und, sobald 14 Tage vorliegen, der BEOBACHTETE Umsatz
 * aus Zufuhr und Gewicht. Der beobachtete steht vor dem berechneten:
 * beides sind Schätzungen. Nichts davon sagt, was jemand essen soll
 * (§81, und docs/ausbau.md Abschnitt 4).
 */
export function NutritionScreen() {
  const { t } = useTranslation()
  const locale = useLocale()
  const { meals, saveMeal, deleteMeal, diary, nutrition, saveNutrition, data, role } = useAppData()
  const today = localDay()
  const [day, setDay] = useState(today)
  const [adding, setAdding] = useState<StoredMeal['slot'] | null>(null)
  const [choosing, setChoosing] = useState(false)
  // Die zuletzt ergänzte Mahlzeit bleibt aufgeklappt, damit man sieht, was dazukam.
  const [added, setAdded] = useState<StoredMeal['slot'] | null>(null)

  const dayMeals = useMemo(() => meals.filter((m) => m.day === day).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot)), [meals, day])
  const totals = useMemo(() => dayMacros(meals, day), [meals, day])
  const coverage = microCoverage(meals, day)

  const weight = entryOn(diary, day)?.weightKg ?? rollingMean(diary, 'weightKg', day, 7).mean
  const bmr = bmrMifflin({ weightKg: weight, heightCm: data.profile.heightCm, ageYears: ageFromBirthDate(data.profile.birthDate), sex: data.profile.sex })
  const tdee = tdeeFromBmr(bmr, nutrition.pal)
  // Schutzregel: ohne belegtes Erwachsenenalter keine Umsatzzahl, auch keine beobachtete.
  const adult = isKnownAdult(data.profile.birthDate, today)
  const observed = useMemo(() => observedTdee(meals, diary, today), [meals, diary, today])
  const observedMetric = useMemo(() => observedTdeeMetric(meals, diary, today), [meals, diary, today])
  const intake28 = useMemo(() => meanIntake(meals, today, OBSERVED_WINDOW_DAYS), [meals, today])

  const addItem = (slot: StoredMeal['slot'], item: StoredMealItem) => {
    const existing = dayMeals.find((m) => m.slot === slot)
    const now = new Date().toISOString()
    saveMeal(existing ? { ...existing, items: [...existing.items, item], updatedAt: now } : { id: newId(), day, slot, items: [item], note: '', createdAt: now, updatedAt: now })
    setAdding(null)
    setAdded(slot)
  }
  const removeItem = (meal: StoredMeal, itemId: string) => {
    const items = meal.items.filter((i) => i.id !== itemId)
    if (items.length === 0) deleteMeal(meal.id)
    else saveMeal({ ...meal, items, updatedAt: new Date().toISOString() })
  }

  return (
    <div className="relative isolate">
      <div className="flex flex-wrap items-end gap-x-2" data-testid="nutrition-date">
        <ScreenHeader className="!mb-3 min-w-0 flex-[1_1_9rem]" eyebrow={dayLabel(day, locale, today)} title={t('nutrition.title')} intro={role === 'coach' ? t('nutrition.introCoach') : t('nutrition.intro')} />
        <div className="mb-2 ml-auto"><DayArrows day={day} today={today} onChange={setDay} /></div>
      </div>
      <WeekStrip day={day} today={today} onChange={setDay} />

      {/* --- Der Tag (Entwurf 075): eine Summe, darunter die drei Nährwerte. Kein Ziel. --- */}
      <DeepCard className="mb-3" data-testid="nutrition-day">
        <h2 className="eyebrow">{day === today ? t('v17.tb.loggedToday') : t('v17.tb.loggedDay')}</h2>
        <MetricValue className="mt-2" size="giant" value={formatNumber(totals.kcal, locale, 0)} unit="kcal" />
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
          {(['protein', 'carbs', 'fat'] as const).map((key) => (
            <li key={key} className="tabular-nums">{formatNumber(totals[key], locale, 0)} g {t(`nutrition.macros.${key}`)}</li>
          ))}
        </ul>
      </DeepCard>
      <Button variant="primary" size="lg" className="min-h-12 w-full" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}>
        {t('v17.tb.addMeal')}
        <Plus size={17} aria-hidden />
      </Button>
      {choosing && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t('nutrition.meal.newSlot')}>
          {SLOTS.filter((slot) => !dayMeals.some((m) => m.slot === slot)).map((slot) => (
            <Button key={slot} variant="outline" size="sm" onClick={() => { setAdding(slot); setChoosing(false) }}>
              + {t(`nutrition.slots.${slot}`)}
            </Button>
          ))}
        </div>
      )}

      {/* --- Mahlzeiten ------------------------------------------------ */}
      <h2 className="section-title mt-4 mb-[11px]">{t('v17.tb.meals')}</h2>
      {dayMeals.length === 0 && adding == null && <p className="k-text mb-4">{t('nutrition.day.empty')}</p>}
      {(dayMeals.length > 0 || adding != null) && (
      <RowGroup className="mb-4">
        {SLOTS.map((slot) => {
          const meal = dayMeals.find((m) => m.slot === slot)
          if (!meal && adding !== slot) {
            // Leere Slots stehen nicht als Zeilen da, sondern hinter «Mahlzeit eintragen».
            return null
          }
          const Icon = SLOT_ICONS[slot]
          const m = meal ? mealMacros(meal) : null
          return (
            <Disclosure
              key={`${slot}-${day}-${meal ? (added === slot ? 'ergaenzt' : '') : 'neu'}`}
              testId={`meal-${slot}`}
              defaultOpen={!meal || added === slot}
              lead={<IconTile><Icon aria-hidden /></IconTile>}
              title={t(`nutrition.slots.${slot}`)}
              value={m ? `${formatNumber(m.kcal, locale, 0)} kcal` : undefined}
            >
              {m && <p className="k-small mb-1">{t('nutrition.meal.sum', { kcal: formatNumber(m.kcal, locale, 0), protein: formatNumber(m.protein, locale, 0), carbs: formatNumber(m.carbs, locale, 0), fat: formatNumber(m.fat, locale, 0) })}</p>}
              {meal && (
                <ul className="divide-y divide-line">
                  {meal.items.map((item) => {
                    const im = itemMacros(item)
                    return (
                      <li key={item.id} className="flex items-center justify-between gap-3 py-2 [&>button]:shrink-0">
                        <div className="min-w-0">
                          <p className="text-[14px] leading-snug hyphens-auto [overflow-wrap:anywhere]">
                            {item.name}
                            <span className="ml-2 text-[12px] text-ink-muted">{t(`nutrition.source.${item.source}`)}</span>
                          </p>
                          <p className="readout text-[12px] text-ink-muted">
                            {item.grams} g · {formatNumber(im.kcal, locale, 0)} kcal · P {formatNumber(im.protein, locale, 0)} · KH {formatNumber(im.carbs, locale, 0)} · F {formatNumber(im.fat, locale, 0)}
                          </p>
                        </div>
                        <Button variant="ghost" size="icon" aria-label={`${t('nutrition.meal.remove')}: ${item.name}`} onClick={() => removeItem(meal, item.id)}>
                          <Trash2 size={14} aria-hidden />
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
              <div className="pt-3">
                {adding === slot ? (
                  <>
                    <FoodSearch onAdd={(item) => addItem(slot, item)} />
                    <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAdding(null)}>
                      {t('actions.close')}
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => setAdding(slot)}>
                    {t('nutrition.meal.addFood')}
                  </Button>
                )}
              </div>
            </Disclosure>
          )
        })}
      </RowGroup>
      )}

      <h2 className="section-title mb-[11px]">{t('v17.tb.nutrients')}</h2>
      <Stat label={t('v17.tb.fiber')} value={formatNumber(totals.fiber, locale, 0)} unit="g" />
      <p className="k-small mt-2 mb-4" data-testid="micro-coverage">
        {coverage.total > 0 ? t('nutrition.day.coverage', { covered: coverage.covered, total: coverage.total }) : t('nutrition.day.empty')}
      </p>
      {role !== 'coach' && <CoachSegments active="/ernaehrung" />}

      {/* --- Bedarf, Verpflegung, Gewichtsband ---------------------------- */}
      <Panel lift className="mb-4">
        <Link to="/fuel" data-testid="nutrition-to-fuel" className="flex items-center justify-between gap-3 px-4 py-3 text-[14px]">
          <span>
            <span className="label-tag block">{t('fuel.eyebrow')}</span>
            {t('fuel.nutritionLink')}
          </span>
          <ArrowRight size={18} aria-hidden />
        </Link>
      </Panel>
      <FuelingPanels day={day} weightKg={weight ?? null} totals={totals} />

      {/* --- Referenz, kein Ziel ------------------------------------------ */}
      <Panel className="mb-4" data-testid="nutrition-reference">
        <PanelHeader title={t('nutrition.reference.title')} note={adult ? t('nutrition.reference.why') : undefined} />
        {adult ? (
          <>
            <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <StatTile
                label={t('nutrition.reference.observed')}
                value={observed ? formatNumber(observed.tdee, locale, 0) : '—'}
                unit={observed ? 'kcal' : undefined}
                emphasis={observed != null}
                meta={observed ? t('nutrition.reference.observedMeta', { days: observed.days, delta: formatNumber(observed.weightDelta, locale, 1) }) : t('nutrition.reference.observedNeeds', { days: 14 })}
              />
              <StatTile label={t('nutrition.reference.tdee')} value={tdee != null ? formatNumber(tdee, locale, 0) : '—'} unit={tdee != null ? 'kcal' : undefined} meta={bmr != null ? t('nutrition.reference.tdeeMeta', { bmr: formatNumber(bmr, locale, 0), pal: nutrition.pal }) : t('nutrition.reference.missing')} />
              <StatTile label={t('nutrition.reference.intake')} value={intake28.mean != null ? formatNumber(intake28.mean, locale, 0) : '—'} unit={intake28.mean != null ? 'kcal' : undefined} meta={intake28.mean != null ? t('nutrition.reference.intakeMeta', { n: intake28.days }) : t('nutrition.day.empty')} />
            </div>
            <div className="border-t border-line px-4 py-3">
              <SegmentedControl
                label={t('nutrition.reference.pal')}
                value={String(nutrition.pal)}
                onChange={(v) => saveNutrition({ pal: Number(v) as Pal })}
                options={PAL_LEVELS.map((p) => ({ value: String(p), label: t(`nutrition.reference.palLevels.${String(p).replace('.', '_')}`), hint: String(p) }))}
                className="flex-wrap"
              />
              <p className="mt-2 text-[13px] leading-snug text-ink-secondary">{t('nutrition.reference.palRule')}</p>
              {observed && <p className="mb-2 text-[13px] leading-snug text-ink-secondary">{t('nutrition.reference.observedRule')}</p>}
              <MetricMeta metric={observedMetric} className="mb-2" />
              <p className="mt-2 text-[13px] leading-snug text-ink-secondary">{t('nutrition.reference.formula')}</p>
              <p className="mt-1 text-[12px] text-ink-muted">{t('nutrition.reference.noTarget')}</p>
            </div>
          </>
        ) : (
          <>
            <StatTile label={t('nutrition.reference.intake')} value={intake28.mean != null ? formatNumber(intake28.mean, locale, 0) : '—'} unit={intake28.mean != null ? 'kcal' : undefined} meta={intake28.mean != null ? t('nutrition.reference.intakeMeta', { n: intake28.days }) : t('nutrition.day.empty')} />
            <div className="border-t border-line px-4 py-3 text-[13px] leading-snug text-ink-secondary" data-testid="nutrition-reference-minor">
              <p>{t('nutrition.reference.minor')}</p>
              {ageAt(data.profile.birthDate, today) == null && (
                <Button asChild variant="outline" size="sm" className="mt-2">
                  <Link to="/profil">{t('nav.profile')}</Link>
                </Button>
              )}
              <p className="mt-2 text-[12px] text-ink-muted">{t('nutrition.reference.noTarget')}</p>
            </div>
          </>
        )}
      </Panel>

      <Panel>
        <div className="px-4 py-3">
          <p className="text-[13px] leading-snug text-ink-secondary">{t('nutrition.links.why')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/tagebuch">
                {t('diary.title')}
                <ArrowRight size={14} aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/cockpit">
                {t('cockpit.title')}
                <ArrowRight size={14} aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/gesundheit">
                {t('health.title')}
                <ArrowRight size={14} aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  )
}
