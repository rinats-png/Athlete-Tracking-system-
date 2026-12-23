/**
 * Steht irgendwo auf dem Bildschirm unlesbarer Text in einem Zahlenfeld («150bpm»), springt der
 * Fokus dorthin und das Speichern bleibt aus: nach aussen gilt das Feld als leer, die Angabe
 * ginge sonst still verloren. Die Meldung steht schon am Feld.
 */
export function focusUnreadable(): boolean {
  const field = document.querySelector<HTMLInputElement>('main input[data-number-state="invalid"]')
  field?.focus()
  return field != null
}
