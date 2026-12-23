/** Felder, die nach aussen als leer gelten, obwohl etwas dasteht. */
export const UNREAD = 'main input:is([data-unreadable], [data-refused])'

/** Unlesbares in einem Satz, der schon abgehakt war: ohne Halt fehlte der Satz im Trainingslog. */
export const UNREAD_SET = 'main input[data-ticked][data-unreadable]'

/**
 * Steht irgendwo auf dem Bildschirm unlesbarer Text in einem Zahlenfeld («150bpm», «-») oder ein
 * Wert, den ein strenges Feld nicht weitergibt (215 °C), springt der Fokus dorthin und das Speichern bleibt aus: nach aussen gilt das Feld als leer, die Angabe
 * ginge sonst still verloren. Die Meldung steht schon am Feld.
 */
export function focusUnreadable(selector = UNREAD): boolean {
  const field = document.querySelector<HTMLInputElement>(selector)
  field?.focus()
  return field != null
}

/** Dasselbe für ein einzelnes Formular, und dort auch für Werte ausserhalb der Grenzen. */
export function focusInvalid(form: Element | null): boolean {
  const field = form?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
  field?.focus()
  return field != null
}
