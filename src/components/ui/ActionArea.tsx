import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Aktionsfläche einer Ansicht: Haupttaste über die ganze Breite, darunter bis
 * zu zwei weitere nebeneinander, die bei grosser Schrift untereinander rücken.
 *
 * Sie liegt IMMER im Inhaltsfluss, nie `fixed` oder `sticky`: so kann sie bei
 * grosser Schrift, kleinem Bildschirm oder offener Tastatur kein Feld
 * verdecken (Befund Satzerfassung). Der Entwurf 17B zeigt es ebenso. Direkt
 * nach den Eingaben setzen; Hinweise zu den Eingaben (`before`) stehen davor.
 */
export function ActionArea({ children, before, secondary, className, testId = 'action-area' }: {
  /** Haupttaste (`Button variant="primary" size="lg"`). */
  children: ReactNode
  /** Was vor dem Bestätigen gelesen werden muss, etwa «Die Zahlen sind vorbelegt». */
  before?: ReactNode
  secondary?: ReactNode
  className?: string
  testId?: string
}) {
  return (
    <div data-testid={testId} className={cn('grid min-w-0 gap-3', className)}>
      {before}
      <div className="grid [&>*]:w-full">{children}</div>
      {secondary && <div className="flex flex-wrap gap-2.5 [&>*]:min-w-[min(100%,8.5rem)] [&>*]:flex-1">{secondary}</div>}
    </div>
  )
}
