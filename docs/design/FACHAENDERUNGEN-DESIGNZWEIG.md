# Fachänderungen im Designzweig

Stand 24.12.2026. `cloud/design-stand` enthält neben der Gestaltung Änderungen
an der Fachlogik, die `cloud/integration` (`b0883ca1`) noch nicht hat. Sie
brauchen vor der Übernahme eine **eigene fachliche Gegenprüfung** durch jemand
anderen als den Erbauer. Bis dahin gilt der Designzweig nicht als reine
Gestaltung.

Ein nachträgliches Abtrennen ist nicht sinnvoll: das neue Leistungsprofil, die
Übersicht, der Bericht und der Planvorschlag bauen auf diesen Regeln auf. Darum
sind sie hier gekennzeichnet statt in einen eigenen Zweig verschoben.

| Änderung | Dateien in `src/domain` | Herkunft | Prüfen |
|---|---|---|---|
| P9: keine Rangziffer, keine verrechnete «Hebel»-Zahl, feste Reihenfolge des Profils | `requirementGap.ts`, `performanceView.ts`, `insights.ts`, `availability.ts` | `472a04c5`, `4f2ab5d2`, `3d4ac1e6` | Reihenfolge überall gleich; kein Text verspricht weiter eine Rangfolge |
| P9: bei mehreren offenen Bereichen wählt die Person selbst (`FocusChips.tsx`) | `coachRecommend.ts`, `trainingPlan.ts` | `4f2ab5d2` | Ohne Wahl entsteht keine Einheit; Sperren und Vorschauschalter gelten weiter |
| Leistungsprofil ohne Fremdvergleich: Entwicklung, Ziele, Vergleich je mit einer Bezugsgrösse | `profilBezug.ts` | `0fc77589`, `fc2cf5a5`, `03196645`, `8242d8e8` | «besser/schlechter» nur gegen die Messschwankung; Richtung einer Achse nur, wenn alle ihre Tests dieselbe haben |
| Literaturwert nur am einzelnen Ergebnis | `scatter.ts`, `meaning.ts` | `f9c0325c` | Vorbehalt steht überall, wo der Wert erscheint |
| Punktwert und Ausgewogenheit entfernt | `performanceScore.ts`, `analytics.ts`, `analyticsCompare.ts`, `coach.ts` | `72074344` | Nirgends ein Gesamtwert 0–100 |

`cloud/b-staerken` (`58a8b5df`) ist seit `5549ee37` eingemischt und selbst noch
in Gegenprüfung. Wo beide Fassungen sich widersprachen, gilt die vorsichtigere
Aussage: kein «grösster Hebel» je Neuzugang, nur «verglichene Achsen»
(`src/domain/availability.ts`). Gemeinsam zu prüfen: `requirementGap.ts`,
`insights.ts`, `meaning.ts`, `availability.ts` und ob «Schwerpunkte» neben den
Stärkenlisten in der Analyse doppelt ist.

Umfang ermitteln: `git diff origin/cloud/integration...cloud/design-stand -- src/domain`

## Mitgeführte Zweige, die in der Integration noch fehlen

Der Designstand enthält gegenüber der Integration nicht nur Gestaltung:

- `cloud/b-bedienung`, `cloud/b-profil`, `cloud/abnahme-marken`: unter anderem
  das Verhalten bei vollem Gerätespeicher in
  `src/lib/store/AppDataProvider.tsx` (ungesicherte Ergebnisse). Das ist
  Speicherlogik und braucht eine eigene Prüfung.
- `cloud/b-staerken`, `cloud/s-staerken-faelle`: Stärken-Analyse, in
  Gegenprüfung, Rechenzeit dort noch bemängelt.
- Sieben Dateien `tests/abnahme-*` weichen darum von der Integration ab
  (a11y, a11yFormulare, gruppen, kraftdreikampf, messverfahren, richtung,
  methodenklassen). Die Änderungen stammen aus den genannten Zweigen.

Umfang ermitteln: `git diff origin/cloud/integration..cloud/design-stand -- src/lib/store src/domain`.
