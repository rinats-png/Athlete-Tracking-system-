import { ConsentPanel } from './ConsentPanel'
import { EntriesPanel } from './EntriesPanel'
import { KeyPanel } from './KeyPanel'
import { SharePanel } from './SharePanel'

/**
 * Was vom Gesundheitsbereich bleibt, wenn er zu ist, weil die Stufe endete oder
 * das Alter nicht passt: die eigenen Angaben ansehen, ausgeben und löschen, eine
 * Einwilligung widerrufen, eine Freigabe zurückziehen und die Zweitschrift auf
 * dem Server nachführen oder löschen. Erfassen und Auswerten gehören dem Bereich.
 *
 * Eine Einwilligung, die sich nur gegen Bezahlung widerrufen lässt, wäre keine.
 * Ist nichts da, steht hier nichts.
 */
export function OwnHealth() {
  return (
    <div className="mt-4 space-y-4" data-testid="health-own">
      <EntriesPanel takeAway />
      <ConsentPanel withdrawOnly />
      <SharePanel revokeOnly />
      <KeyPanel existingOnly />
    </div>
  )
}
