import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const button = cva(
    // Pillenform und eine spürbare Antwort auf die Berührung: der Knopf sinkt
  // kurz ein. Ohne diese Rückmeldung wirkt eine schwebende Oberfläche
  // unbeteiligt — man tippt und weiss nicht, ob es angekommen ist.
  // Kein whitespace-nowrap (R7): bei großer Systemschrift bricht die
  // Beschriftung um und der Knopf wächst in die Höhe, statt über den Rand
  // zu laufen; einzeilig bleibt er bei 44 bzw. 49 px.
  'inline-flex max-w-full items-center justify-center gap-2.5 text-center leading-tight rounded-pill font-[690] transition-[background-color,color,border-color,transform,box-shadow] duration-[var(--motion-fast)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        // Aktion (17B): auf hellem Grund Waldgrün, auf dunklen Karten und im Dunkelmodus Limette.
        primary:
          '[background:var(--k-action)] text-[color:var(--k-action-ink)] hover:brightness-[1.06]',
        // Zweite Möglichkeit: leise Fläche mit grüner Schrift, kein Rahmen (Kit «alt»).
        // `outline` heisst nur noch so, damit bestehende Aufrufe gültig bleiben.
        secondary:
          'bg-[var(--k-second)] text-[color:var(--k-second-ink)] hover:brightness-[0.97] forced-colors:border',
        outline:
          'bg-[var(--k-second)] text-[color:var(--k-second-ink)] hover:brightness-[0.97] forced-colors:border',
        // Endgültiges (löschen, verwerfen): Rot nur hier und bei Sicherheit.
        danger:
          'bg-[var(--k-tone-stop)] text-[color:var(--k-tone-stop-ink)] hover:brightness-[0.97] forced-colors:border',
        ghost: 'text-ink-secondary hover:text-ink hover:bg-accent-quiet',
      },
      // Alle Grössen halten die 44-px-Untergrenze für Trefferflächen ein.
      // Ein optisch kleinerer Knopf mit unsichtbar vergrösserter Fläche wäre
      // für Tastatur und Screenreader nicht dasselbe.
      size: {
        sm: 'min-h-11 px-4 py-2 text-[0.8125rem]',
        md: 'min-h-11 px-4 py-2 text-[0.875rem]',
        lg: 'min-h-[49px] px-[15px] py-2.5 text-[0.875rem] lg:text-[0.9375rem]',
        icon: 'h-[44px] w-[44px]',
      },
    },
    defaultVariants: { variant: 'outline', size: 'md' },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof button> {
  asChild?: boolean
}

export function Button({ className, variant, size, asChild, ...props }: ButtonProps) {
  const Component = asChild ? Slot : 'button'
  return <Component className={cn(button({ variant, size }), className)} {...props} />
}
