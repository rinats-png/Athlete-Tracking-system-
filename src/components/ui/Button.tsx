import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const button = cva(
  'kydon-button gap-2 disabled:pointer-events-none disabled:opacity-55',
  {
    variants: {
      variant: {
        primary:
          'border border-[var(--primary-outline)] bg-accent text-accent-ink hover:bg-accent/90',
        outline:
          'border border-line-strong text-ink hover:bg-accent-quiet',
        ghost: 'text-ink-secondary hover:text-ink hover:bg-accent-quiet',
      },
      // Alle Grössen halten die 44-px-Untergrenze für Trefferflächen ein.
      // Ein optisch kleinerer Knopf mit unsichtbar vergrösserter Fläche wäre
      // für Tastatur und Screenreader nicht dasselbe.
      size: {
        sm: 'min-h-11 px-3 py-1 text-[13px]',
        md: 'min-h-11 px-4 py-2 text-sm',
        lg: 'min-h-[52px] px-5 py-2',
        icon: 'min-h-11 w-11 shrink-0',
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
