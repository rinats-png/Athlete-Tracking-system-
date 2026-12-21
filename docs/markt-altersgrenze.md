# Altersgrenze 18 für den ersten Marktstart (D10)

Stand: 21.12.2026 · Auftrag D10 · Branch-Basis `kydon-redesign` (30ded73)
Rechtliche Einordnung: [rechtsfragen-strukturiert.md](rechtsfragen-strukturiert.md), Abschnitt 3 und W1.

> **Befund vorweg:** Die Altersgrenze 18 ist im Repo **nicht durchgängig** abgesichert. Die Gesundheitsfunktionen und
> der Trainer-Minderjährigenschutz setzen 18 Jahre. Die Einwilligungen und die Rechtstexte setzen 16 Jahre. Die Registrierung
> fragt kein Alter ab. Eine Sperre für unter 18-Jährige wäre keine Änderung, die nur der Code trägt: sie berührt
> Rechtstexte, Einwilligungen und Konto-Flow. Deshalb wurde **nichts geändert**; der Vorschlag steht unten.

## 1. Was heute gilt

| Ort | Regel | Fundstelle |
|---|---|---|
| Registrierung (Konto) | Name, E-Mail, Passwort. **Kein Alter**. | `src/features/auth/AuthScreen.tsx` |
| Onboarding, Profil | Geburtsdatum ist **Pflicht** für den Weiterklick (`missing`), aber **ohne Untergrenze**. Nur das Höchstdatum (heute) ist gesetzt. | `src/features/onboarding/OnboardingFlow.tsx` (Zeilen 131, 730–741), `src/features/profile/ProfileScreen.tsx` (Zeile 148–151) |
| Einwilligung Gesundheitsdaten (Art. 9) | Bestätigung «Mindestalter 16» (Art. 8 DSGVO). | `src/features/shared/SensitiveConsent.tsx`, `src/features/legal/texts.ts` |
| Einwilligung KI (Coach Copilot) | Mindestalter 16 im Einwilligungstext. | `src/features/shared/AiConsent.tsx`, `src/features/legal/texts.ts` |
| Gesundheitsbereich (S5-Vorbereitung) | `HEALTH_MIN_AGE = 18`; Tor über `ageAllows`. Ohne Geburtsdatum gesperrt. | `src/lib/store/schema.ts` (Zeile 1269), `src/domain/health.ts` (Zeile 96), `src/features/health/HealthScreen.tsx` |
| Trainer-Minderjährigenschutz | Athleten unter 18 Jahren: Plan-Versand und Freigaben nur mit Bestätigung der Erziehungsberechtigten; Puls-Freigabe technisch ausgeschlossen. Greift nur bei bekanntem Geburtsdatum. | `src/domain/minor.ts` (Entscheidung des Inhabers, 5.10.2026), `src/features/plan/PlanOffersPanel.tsx`, `src/features/plan/AssignmentShares.tsx` |
| Rechtstexte | 18 nur im Trainer-Teil (Minderjährige) und Gesundheitsteil. Nutzung allgemein: keine Altersangabe. | `src/features/legal/texts.ts` (Zeilen 106, 151, 153, 205, 675 sowie EN-Fassungen) |
| Store (native Fassung) | Altersfragebogen (Apple) und IARC (Google) offen. | `docs/native-app.md` §2 |

## 2. Bewertung

- **Technisch 18 für den Gesundheitsbereich: ja, abgesichert.** Das Tor hängt am Geburtsdatum. Ohne Geburtsdatum bleibt es zu.
- **Technisch 18 für das Konto insgesamt: nein.** Wer sich registriert, braucht kein Geburtsdatum, um das Konto anzulegen.
  Im Onboarding wird das Geburtsdatum verlangt, aber ein Jugendlicher mit 14 Jahren kommt weiter.
- **Texte:** Die Rechtstexte nennen 16 Jahre für die Einwilligung. Eine Grenze 18 für die Nutzung insgesamt steht nirgends.
  Ein Marktstart für Erwachsene ab 18 müsste die Nutzungsbedingungen und die Datenschutzerklärung ergänzen. Das ist
  Juristenarbeit (J), nicht Code.
- **Selbstangabe:** Ein Geburtsdatum im Formular ist eine Selbstangabe. Keine Altersverifikation. Das muss im Text
  stehen, wenn die Grenze 18 als Schutz verkauft wird.
- **Bestand:** Bestandskonten mit Geburtsdatum unter 18 sind von einer Onboarding-Sperre nicht betroffen. Dafür braucht es
  eine Regel für bestehende Konten (B, J).

## 3. Vorschlag (nicht umgesetzt)

Entscheidung des Betreibers nötig, bevor etwas gebaut wird (Rechtstexte, Konto, Bestand):

1. **Stufe A (klein, rein clientseitig):** Im Onboarding nach dem Geburtsdatum eine Prüfung: Alter unter 18 →
   Weiter gesperrt, Hinweistext, kein Konto-Abschluss. Dateien: `src/features/onboarding/OnboardingFlow.tsx`
   (Schritt 3), `src/domain/ageClass.ts` oder neue Funktion in `src/domain/` (rein, ohne React). Prüffall in
   `tests/onboarding*.spec.ts` (bisher kein eigener Altersprüffall). Texte in **allen 8 Sprachen** (`src/i18n/`).
   Schwäche: Die Sperre gilt nur im Formular. Ein Jugendlicher kann ein anderes Datum eintragen.
2. **Stufe B (Serverseitig):** Geburtsdatum als Pflichtfeld in `accounts` mit Prüfung in einer Funktion. Migration
   mit RLS in derselben Migration (§19 Regel 4). Nur mit Freigabe, weil es eine Schemaänderung ist (Regel 2).
3. **Rechtstexte:** Nutzungsbedingungen und Datenschutzerklärung auf den gewählten Wert bringen. Der Text
   steht unter Juristenvorbehalt (Vorlage: W1 in `rechtsfragen-strukturiert.md`).
4. **Bestand:** Festlegen, was mit bestehenden Konten unter 18 Jahren geschieht.

**Empfehlung:** Erst Betreiberentscheidung zu W1 (16 oder 18). Danach Stufe A als kleinster Schritt, mit Text in
allen 8 Sprachen und Prüffall. Stufe B nach Juristenantwort.

## 4. Was nicht geprüft wurde

- Die Laufzeit der Sperre im Browser (kein Playwright-Lauf in dieser Runde).
- Die Store-Altersfragebogen-Antworten (Store-Konten nicht angelegt).
- Die Seiten im Trainer-Bereich außerhalb des Plan-Versands.

## 5. Betreiberfrage

Welche Grenze gilt für das Konto insgesamt: 16 (wie Einwilligung), 18 (wie Marktstart D10) oder 18 nur für den Gesundheitsbereich
(wie heute)?
