import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const button = cva(
    // Pillenform und eine spürbare Antwort auf die Berührung: der Knopf sinkt
  // kurz ein. Ohne diese Rückmeldung wirkt eine schwebende Oberfläche
  // unbeteiligt — man tippt und weiss nicht, ob es angekommen ist.
  // Kein whitespace-nowrap (R7): bei großer Systemschrift bricht die
  // Beschriftung um und der Knopf wächst in die Höhe, statt über den Rand
  // zu laufen; einzeilig bleibt er bei 44 bzw. 48 px.
  'inline-flex max-w-full items-center justify-center gap-2 text-center leading-tight rounded-pill font-semibold transition-[background-color,color,border-color,transform,box-shadow] duration-[var(--motion-fast)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        // Aktion (17B): auf hellem Grund Dunkelgrün, auf dunklen Karten und im Dunkelmodus Limette.
        primary:
          '[background:var(--k-action)] text-[color:var(--k-action-ink)] shadow-[inset_0_1px_0_var(--k-action-edge),var(--elev-1)] hover:brightness-[1.06]',
        outline:
          'border border-line bg-surface-raised text-ink hover:bg-accent-quiet',
        ghost: 'text-ink-secondary hover:text-ink hover:bg-accent-quiet',
      },
      // Alle Grössen halten die 44-px-Untergrenze für Trefferflächen ein.
      // Ein optisch kleinerer Knopf mit unsichtbar vergrösserter Fläche wäre
      // für Tastatur und Screenreader nicht dasselbe.
      size: {
        sm: 'min-h-11 px-4 py-1.5 text-[14px]',
        md: 'min-h-11 px-5 py-1.5 text-[15px]',
        lg: 'min-h-12 px-6 py-1.5 text-[16px]',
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
