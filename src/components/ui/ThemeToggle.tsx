import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useTheme, type ThemePreference } from '@/lib/theme'
import { cn } from '@/lib/utils'

const OPTIONS: { value: ThemePreference; icon: typeof Sun; labelKey: string }[] = [
  { value: 'light', icon: Sun, labelKey: 'theme.light' },
  { value: 'dark', icon: Moon, labelKey: 'theme.dark' },
  { value: 'system', icon: Monitor, labelKey: 'theme.system' },
]

export function ThemeToggle() {
  const { preference, setPreference } = useTheme()
  const { t } = useTranslation()

  return (
    <div
      role="radiogroup"
      aria-label={t('theme.label')}
      className="inline-flex items-stretch rounded-pill bg-[var(--segment-track)] p-1"
    >
      {OPTIONS.map(({ value, icon: Icon, labelKey }) => {
        const selected = preference === value
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={t(labelKey)}
            onClick={() => setPreference(value)}
            className={cn(
              // 44 px Kantenlänge: die kleinste zuverlässig treffbare Fläche.
              'flex h-[44px] w-[44px] items-center justify-center rounded-pill transition-colors',
              selected ? 'bg-[var(--segment-on)] text-[var(--segment-on-ink)] shadow-[var(--elev-1)]' : 'text-ink-secondary hover:text-ink',
            )}
          >
            <Icon size={18} strokeWidth={1.8} aria-hidden />
            <span className="sr-only">{t(labelKey)}</span>
          </button>
        )
      })}
    </div>
  )
}
