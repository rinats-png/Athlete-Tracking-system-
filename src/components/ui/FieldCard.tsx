import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Feld des Entwurfs (Kit «lineform»): Karte mit kleiner Beschriftung oben und
 * dem Wert darunter. Der Rahmen (3:1, WCAG 1.4.11) ist eine dokumentierte
 * Abweichung: ohne ihn wäre das Feld auf dem hellen Grund kaum zu erkennen.
 *
 * `children` ist die Eingabe selbst; sie bekommt `id={htmlFor}` und die Klasse
 * `fieldInput`. `before`/`after` nehmen Minus/Plus oder ein Zeichen auf.
 */
export function FieldCard({ label, htmlFor, required, unit, before, after, invalid, message, note, children, className }: {
  label: ReactNode
  htmlFor?: string
  required?: boolean
  unit?: ReactNode
  before?: ReactNode
  after?: ReactNode
  invalid?: boolean
  /** Fehlertext unter dem Feld; `id` für `aria-describedby` vergibt der Aufrufer. */
  message?: { id: string; text: ReactNode } | null
  note?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <div
        data-invalid={invalid || undefined}
        className="field-box rounded-[var(--radius-field)] border bg-surface px-[15px] pt-[11px] pb-0.5 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[var(--focus)]"
      >
        <label htmlFor={htmlFor} className="k-small block hyphens-auto [overflow-wrap:anywhere]">{label}{required && <span aria-hidden> *</span>}</label>
        <div className="flex items-center gap-2">
          {before}
          <div className="flex min-w-0 flex-1 items-center gap-1.5">{children}{unit && <span className="shrink-0 text-[13px] text-ink-secondary">{unit}</span>}</div>
          {after}
        </div>
      </div>
      {message && <p id={message.id} role="alert" className="mt-1 text-[12px] text-critical">{message.text}</p>}
      {note && <p className="k-small mt-1">{note}</p>}
    </div>
  )
}

/** Eingabe in einer `FieldCard`: 44 px hoch, 16 px Schrift (kein Zoom unter iOS), ohne eigenen Rahmen. */
export const fieldInput = 'min-h-11 w-full min-w-0 appearance-none bg-transparent text-[16px] font-[690] text-ink outline-none! placeholder:font-normal placeholder:text-ink-muted'

export function TextFieldCard({ label, note, message, unit, after, className, ...rest }: { label: string; note?: ReactNode; message?: string | null; unit?: ReactNode; after?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <FieldCard label={label} htmlFor={id} required={rest.required} unit={unit} after={after} note={note} invalid={!!message} message={message ? { id: `${id}-fehler`, text: message } : null} className={className}>
      <input {...rest} id={id} aria-invalid={message ? true : rest['aria-invalid']} aria-describedby={message ? `${id}-fehler` : rest['aria-describedby']} className={fieldInput} />
    </FieldCard>
  )
}

export function SelectFieldCard({ label, note, className, children, ...rest }: { label: string; note?: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <FieldCard label={label} htmlFor={id} required={rest.required} note={note} after={<ChevronDown size={17} aria-hidden className="pointer-events-none -ml-6 shrink-0 text-ink-secondary" />} className={className}>
      <select {...rest} id={id} className={cn(fieldInput, 'pr-6')}>{children}</select>
    </FieldCard>
  )
}

/** Suchfeld (48 px): Lupe links, rechts Platz für die Filtertaste. */
export function SearchField({ label, after, className, ref, ...rest }: { label: string; after?: ReactNode; ref?: Ref<HTMLInputElement> } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <div className={cn('field-box flex min-h-12 items-center gap-2.5 rounded-[var(--radius-field)] border bg-surface pl-[15px] focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-[var(--focus)] lg:min-h-[57px]', after ? 'pr-0.5' : 'pr-[15px]', className)}>
      <Search size={20} aria-hidden className="shrink-0 text-ink-secondary" />
      <input ref={ref} type="search" aria-label={label} placeholder={label} {...rest} className="min-h-11 w-full min-w-0 bg-transparent text-[16px] text-ink outline-none! placeholder:text-[14px] placeholder:text-ink-secondary" />
      {after}
    </div>
  )
}
