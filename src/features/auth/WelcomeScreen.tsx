import { useTranslation } from 'react-i18next'
import { Activity, ArrowRight, ShieldCheck } from 'lucide-react'
import { useLocale } from '@/features/shared/useLocale'
import { DISCIPLINES } from '@/data/sportProfiles'
import { SportArt } from '@/components/signature/SportArt'
import { Button } from '@/components/ui/Button'
import karteAnalyse from '@/assets/landing/karte-analyse.webp'
import karteNorm from '@/assets/landing/karte-norm.webp'
import { pick } from '@/i18n/pick'

const capabilities = [
  { image: null, key: 'protocol' },
  { image: karteAnalyse, key: 'dimensions' },
  { image: karteNorm, key: 'reference' },
] as const

export function WelcomeScreen({ onEnter }: { onEnter: (mode: 'own' | 'demo') => void }) {
  const { t } = useTranslation()
  const locale = useLocale()

  return (
    <div className="mx-auto max-w-7xl px-4 text-ink sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-4">
        <p className="flex items-center gap-2 text-xl font-semibold tracking-[-0.045em]">
          <Activity size={20} className="text-accent-text" aria-hidden /> KYDON
        </p>
        <nav className="flex flex-wrap gap-x-4" aria-label={t('welcome.halo.navLabel')}>
          {(['what', 'how', 'privacy'] as const).map((id) => (
            <a key={id} href={`#${id}`} className="flex min-h-11 items-center text-xs text-ink-secondary underline-offset-4 hover:underline sm:text-sm">
              {t(`welcome.halo.nav.${id}`)}
            </a>
          ))}
        </nav>
      </header>

      <main>
        <section className="grid items-center gap-7 py-9 md:grid-cols-[1.1fr_0.9fr] md:gap-12 md:py-14">
          <div className="min-w-0">
            <p className="label-tag mb-3">{t('welcome.eyebrow')}</p>
            <h1 className="max-w-[17ch] text-[clamp(2.4rem,5.8vw,5.5rem)] leading-[1.05] font-semibold tracking-[-0.065em] text-balance">
              {t('welcome.headline')}
            </h1>
            <p className="mt-4 max-w-[45ch] text-base leading-relaxed text-ink-secondary">{t('welcome.body')}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button className="justify-between gap-4" onClick={() => onEnter('own')}>
                {t('welcome.startOwn')} <ArrowRight size={17} aria-hidden />
              </Button>
              <Button variant="outline" onClick={() => onEnter('demo')}>{t('welcome.viewDemo')}</Button>
            </div>
          </div>
          <div className="relative min-h-52 overflow-hidden rounded-[var(--radius)] bg-surface-sunken sm:min-h-72 lg:min-h-96">
            <SportArt disciplineId="judo" categoryId="combat" className="absolute inset-0 size-full object-cover" />
          </div>
        </section>

        <section id="what" className="border-t border-line py-9 md:py-14">
          <h2 className="max-w-3xl text-2xl leading-tight font-semibold tracking-[-0.035em] sm:text-4xl">{t('welcome.halo.aboutHeadline')}</h2>
          <p className="mt-3 max-w-[66ch] text-sm leading-relaxed text-ink-secondary">{t('welcome.halo.aboutBody')}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {capabilities.map(({ key, image }) => (
              <article key={key} className="scope-stone overflow-hidden rounded-[var(--radius)] border border-line bg-surface">
                <div className="relative h-28 overflow-hidden bg-surface-sunken">
                  {image
                    ? <img src={image} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                    : <SportArt disciplineId="judo" categoryId="combat" className="size-full object-cover" />}
                </div>
                <div className="p-4 sm:p-5">
                  <h3 className="text-lg font-semibold">{t(`welcome.halo.cards.${key}.title`)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{t(`welcome.halo.cards.${key}.body`)}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <div className="mb-9 grid gap-3 md:grid-cols-2">
          <section id="how" className="scope-stone rounded-[var(--radius)] border border-line bg-surface p-5 sm:p-7">
            <h2 className="text-xl font-semibold">{t('welcome.halo.missionA')} {t('welcome.halo.missionB')}</h2>
            <p className="mt-2 max-w-[55ch] text-sm leading-relaxed text-ink-secondary">{t('welcome.halo.missionBody')}</p>
            <details className="mt-4 border-t border-line pt-2">
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">{t('onboarding.sport.title')}</summary>
              <ul className="mt-2 grid gap-2 text-sm text-ink-secondary sm:grid-cols-2">
                {DISCIPLINES.map((discipline) => <li key={discipline.id}>{pick(discipline.name, locale)}</li>)}
              </ul>
            </details>
          </section>
          <section id="privacy" className="scope-stone rounded-[var(--radius)] border border-line bg-surface p-5 sm:p-7">
            <ShieldCheck className="mb-3 text-accent-text" size={21} aria-hidden />
            <h2 className="text-xl font-semibold">{t('welcome.halo.nav.privacy')}</h2>
            <p className="mt-2 max-w-[55ch] text-sm leading-relaxed text-ink-secondary">{t('welcome.privacy')}</p>
          </section>
        </div>
      </main>

      <footer className="border-t border-line py-5">
        <p className="max-w-[70ch] text-xs leading-relaxed text-ink-muted">{t('welcome.legal')}</p>
        <div className="flex flex-wrap gap-x-4 text-sm">
          <a href="/nutzungsbedingungen" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('welcome.legalTerms')}</a>
          <a href="/datenschutz" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('welcome.legalPrivacy')}</a>
          <a href="/impressum" className="inline-flex min-h-11 items-center underline underline-offset-4">{t('legal.imprint.title')}</a>
        </div>
      </footer>
    </div>
  )
}
