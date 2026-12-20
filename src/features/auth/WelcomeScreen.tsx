import { useTranslation } from 'react-i18next'
import { ArrowRight, ArrowUpRight, ShieldCheck } from 'lucide-react'
import { KydonFocus } from '@/components/kydon/KydonFormen'
import { useTheme } from '@/lib/theme'
import { useLocale } from '@/features/shared/useLocale'
import { DISCIPLINES } from '@/data/sportProfiles'
import { SportArt } from '@/components/signature/SportArt'
import karteAnalyse from '@/assets/landing/karte-analyse.webp'
import karteNorm from '@/assets/landing/karte-norm.webp'
import { pick } from '@/i18n/pick'
import { Atmosphere } from './Atmosphere'
import { BrandMark } from '@/components/kydon/BrandMark'

/**
 * Der Einstieg: welcher Bestand — der eigene oder der Beispielsatz.
 *
 * Redesign nach 63461/63462 (docs/redesign.md): ruhiges Morgen- bzw.
 * Abendlicht hinter Marke und Begrüßung, darunter EINE geformte Fokusfläche
 * mit dem klaren nächsten Schritt («Eigenen Bestand anlegen»), daneben leise
 * die Demo. Was KYDON misst und wie es denkt, folgt in ruhigen Glasgruppen;
 * lange Texte stehen in einer lesbaren Spalte. Keine Versalzeilen, keine
 * Eckklammern, keine dauernde Bewegung.
 *
 * Unverändert: Texte, Sprungmarken (#what, #how, #privacy), die Verweise
 * auf die Rechtstexte und — DAS LAUFBAND TRÄGT KEINE VEREINSNAMEN — die
 * Sportarten mit tatsächlich hinterlegtem Testprofil (§81). Der Einstiegs-
 * knopf steht bewusst nur einmal auf der Seite (gleichnamige Schaltflächen
 * wären für einen Bildschirmleser nicht unterscheidbar).
 */
export function WelcomeScreen({ onEnter }: { onEnter: (mode: 'own' | 'demo') => void }) {
  const { t } = useTranslation()
  const locale = useLocale()
  const { resolved } = useTheme()

  const headline = t('welcome.halo.lines', { returnObjects: true }) as string[]
  /* Die erste Karte trägt ein Sportmotiv in beiden Fassungen; die beiden
     anderen zeigen Diagramm und Referenzkurve, die es nur einmal gibt. */
  const cards = [
    { image: null, key: 'protocol' },
    { image: karteAnalyse, key: 'dimensions' },
    { image: karteNorm, key: 'reference' },
  ] as const

  return (
    <div className="relative isolate min-h-dvh overflow-x-clip text-ink">
      <Atmosphere />

      <div className="mx-auto max-w-5xl px-[var(--k-gutter)] lg:px-10">
        {/* --- Kopf ------------------------------------------------------ */}
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <div className="flex flex-col gap-1">
            <BrandMark />
            <span className="pl-[42px] text-[12.5px] text-ink-muted">{t('welcome.halo.version')}</span>
          </div>
          <nav aria-label={t('welcome.halo.navLabel')} className="-mr-2 flex flex-wrap items-center gap-x-1">
            {(['what', 'how', 'privacy'] as const).map((id) => (
              <a
                key={id}
                href={`#${id}`}
                className="flex min-h-11 items-center gap-1 rounded-pill px-2 text-[13px] font-medium text-ink-secondary transition-colors hover:text-ink"
              >
                {t(`welcome.halo.nav.${id}`)}
                <ArrowUpRight size={13} strokeWidth={2} aria-hidden />
              </a>
            ))}
          </nav>
        </header>

        {/* --- Begrüßung und nächster Schritt ----------------------------- */}
        <section className="grid gap-6 pt-10 pb-12 lg:grid-cols-12 lg:items-end lg:gap-10 lg:pt-20 lg:pb-20">
          <div className="lg:col-span-7">
            <p className="label-tag">{t('welcome.eyebrow')}</p>
            <h1 className="font-display mt-2 text-[clamp(32px,8.4vw,60px)] leading-[1.06] font-semibold text-ink">
              {headline.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </h1>
          </div>

          <div className="lg:col-span-5">
            <KydonFocus dark={resolved === 'dark'} className="today-focus">
              <div className="relative">
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-glass-border bg-glass-strong px-3 py-1 text-[13px] font-medium text-ink shadow-[inset_0_1px_0_var(--glass-edge)]">
                  <ShieldCheck size={14} className="text-accent-text" aria-hidden />
                  {t('welcome.halo.since')}
                </span>
                <p className="mt-3 max-w-[36ch] text-[15px] leading-relaxed text-ink-secondary">{t('welcome.body')}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <button
                    type="button"
                    onClick={() => onEnter('own')}
                    className="k-action inline-flex items-center gap-2 px-5 text-[15px] font-semibold"
                  >
                    {t('welcome.startOwn')}
                    <ArrowRight size={16} aria-hidden />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnter('demo')}
                    className="min-h-11 rounded-pill px-2 text-[15px] font-medium text-ink underline-offset-4 hover:underline"
                  >
                    {t('welcome.viewDemo')}
                  </button>
                </div>
              </div>
            </KydonFocus>
          </div>
        </section>

        {/* --- Was gemessen wird ----------------------------------------- */}
        <section id="what" className="scroll-mt-6 pb-12">
          <div className="grid gap-4 lg:grid-cols-12 lg:gap-10">
            <p className="label-tag first-letter:uppercase lg:col-span-4">{t('welcome.halo.aboutLabel')}</p>
            <div className="lg:col-span-8">
              <h2 className="font-display max-w-[28ch] text-[24px] leading-[1.2] font-semibold sm:text-[32px]">
                {t('welcome.halo.aboutHeadline')}
              </h2>
              <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-ink-secondary sm:text-[16px]">
                {t('welcome.halo.aboutBody')}
              </p>
            </div>
          </div>

          {/* Eine breite Karte mit Motiv, zwei schmalere daneben — kein
              gleichförmiges Raster. */}
          <div className="mt-6 grid gap-3 md:grid-cols-[1.15fr_1fr_1fr]">
            {cards.map((card, i) => (
              <article
                key={card.key}
                className={`panel relative flex min-h-[150px] overflow-hidden ${i === 0 ? 'md:min-h-[320px]' : ''}`}
              >
                <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-[46%] md:inset-x-0 md:top-0 md:bottom-auto md:h-[55%] md:w-auto">
                  {card.image ? (
                    <img src={card.image} alt="" loading="lazy" className="size-full object-cover opacity-80" />
                  ) : (
                    <SportArt disciplineId="judo" categoryId="combat" className="size-full opacity-80" position="50% 30%" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-[var(--surface)] via-[color-mix(in_oklab,var(--surface)_40%,transparent)] to-transparent md:bg-gradient-to-t" />
                </div>
                <div className="relative mt-auto max-w-[62%] p-[18px] md:max-w-none md:p-5">
                  <h3 className="text-[20px] leading-tight font-semibold">{t(`welcome.halo.cards.${card.key}.title`)}</h3>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink-secondary">
                    {t(`welcome.halo.cards.${card.key}.body`)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* --- Haltung ---------------------------------------------------- */}
        <section id="how" className="scroll-mt-6 pb-12">
          <div className="panel grid gap-6 p-[22px] sm:p-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5">
              <p className="label-tag first-letter:uppercase">{t('welcome.halo.missionLabel')}</p>
              <h2 className="font-display mt-2 text-[27px] leading-[1.15] font-semibold sm:text-[36px]">
                {t('welcome.halo.missionA')} {t('welcome.halo.missionB')}
              </h2>
              <p className="mt-3 text-[13px] text-ink-muted">{t('welcome.halo.claim')}</p>
            </div>
            <div className="lg:col-span-7">
              <p className="max-w-[56ch] text-[15px] leading-relaxed text-ink-secondary sm:text-[16px]">
                {t('welcome.halo.missionBody')}
              </p>
              <p className="mt-4 text-[13px] text-ink-muted">{t('welcome.halo.systemNote')}</p>
              <p
                id="privacy"
                className="mt-5 flex max-w-[56ch] scroll-mt-6 items-start gap-2.5 rounded-[var(--radius-md)] border border-glass-border bg-accent-quiet px-4 py-3 text-[14px] leading-relaxed text-ink-secondary"
              >
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
                {t('welcome.privacy')}
              </p>
            </div>
          </div>

          {/* Echte Sportarten mit hinterlegtem Testprofil — ruhig als Liste,
              nicht mehr als Laufband. */}
          <ul className="mt-6 flex flex-wrap gap-1.5" aria-label={t('welcome.points.0')}>
            {DISCIPLINES.map((discipline) => (
              <li
                key={discipline.id}
                className="rounded-pill border border-glass-border bg-glass px-3 py-1 text-[13px] text-ink-secondary"
              >
                {pick(discipline.name, locale)}
              </li>
            ))}
          </ul>
        </section>

        {/* --- Fuss ------------------------------------------------------- */}
        <footer className="pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
          {/*
            Die Zusage verweist auf Dokumente, die es gibt. Gewöhnliche
            Verweise, kein Router-Link: dieser Bildschirm steht VOR dem
            Router; ein <Link> ohne Router-Kontext wirft.
          */}
          <p className="mx-auto max-w-[56ch] text-center text-[13px] leading-relaxed text-ink-muted">
            {t('welcome.legal')}{' '}
            <a href="/nutzungsbedingungen" className="underline underline-offset-2">
              {t('welcome.legalTerms')}
            </a>{' '}
            ·{' '}
            <a href="/datenschutz" className="underline underline-offset-2">
              {t('welcome.legalPrivacy')}
            </a>{' '}
            ·{' '}
            <a href="/impressum" className="underline underline-offset-2">
              {t('welcome.legalImprint')}
            </a>
          </p>
          <div className="mt-8 flex justify-center">
            <BrandMark size={22} className="opacity-70" />
          </div>
        </footer>
      </div>
    </div>
  )
}
