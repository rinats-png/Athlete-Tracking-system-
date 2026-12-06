import type { ReactNode } from 'react'
import { formatDate } from '@/lib/format'
import type { AppLocale } from '@/i18n/locales'

export const fieldStyle = 'min-h-11 w-full min-w-0 rounded-soft border border-line-strong bg-surface-sunken px-3 py-2 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text'
export const areaStyle = `${fieldStyle} min-h-24`

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 content-start gap-1 text-sm font-medium">{label}{children}</label>
}

export function asNumber(data: FormData, key: string): number | null {
  const value = data.get(key)
  return typeof value === 'string' && value.trim() !== '' ? Number(value) : null
}

export function textValue(data: FormData, key: string): string {
  return String(data.get(key) ?? '').trim()
}

export function formatDay(day: string, locale: AppLocale): string {
  return formatDate(`${day}T12:00:00`, locale)
}
