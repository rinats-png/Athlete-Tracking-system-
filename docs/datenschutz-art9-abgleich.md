# Gesundheitsnahe Angaben im Abgleich (Art. 9 DSGVO)

Stand: 22.12.2026 · gehört zu «Konto Pflicht, Abgleich automatisch»

## Warum

Seit das Konto Pflicht ist und der Abgleich von selbst läuft, ist «Abgleich
einschalten» keine Einwilligung mehr. Für Leistungsdaten trägt der Vertrag
(Art. 6 Abs. 1 lit. b). Einige Angaben können aber Gesundheitsdaten sein; für
sie braucht es eine **ausdrückliche Einwilligung** (Art. 9 Abs. 2 lit. a).

## Welche Angaben

Die Liste steht an genau einer Stelle: `src/domain/sensitiveData.ts`.

| Bereich | Felder |
|---|---|
| Befinden | Tagebuch: Schlafdauer, Schlafqualität, Energie, Stress, Muskelkater; Testtermin: Readiness |
| Herz | Beobachtungen HRV und Ruhepuls; Ruhepuls in Profil und Körperwerten; Puls (Mittel, Max) erledigter Einheiten |
| Körper | Körperfett (Körperwerte, Beobachtungen DXA/BIA), Magermasse, Grundumsatz |
| Beschwerden | Magen-Darm-Angabe und Energiegefühl einer Einheit, Schmerzmarke, CK-Wert, DOMS |
| Abgeleitetes | Quittierte Hinweise aus Schlaf, HRV, Ruhepuls und Belastung (`insightState`), gesundheitsnahe Kennzahlen und Auslöser einer Trainingsentscheidung (`decisions`) |

Ein neues Feld im Bestand fällt auf: `tests/abgleich-felder.spec.ts` vergleicht
das Schema mit einer eingestuften Liste (`tests/abgleichFelder.ts`) und
scheitert, solange das Feld dort nicht als «geht mit», «gesundheitsnah» oder
«nie» steht.

Nicht dabei: die Gesundheitsschicht und die Peak Week — die gehen nie in den
Abgleich (`stripHealth`), mit oder ohne diese Einwilligung.

## Ablauf

1. **Registrierung:** eigener Block, freiwillig, nicht vorausgewählt, mit
   Altersbestätigung (16). Trainer bestätigen, dass die Einwilligungen ihrer
   Athleten vorliegen (`kind = 'coach'`). Ohne Haken entsteht das Konto
   trotzdem (keine Kopplung, Art. 7 Abs. 4).
2. Die Wahl liegt zuerst auf dem Gerät (`kydon.sensitive.consent.v1`,
   `pending`), weil es vor der E-Mail-Bestätigung keine Sitzung gibt. Sie
   gilt nur für die E-Mail, mit der sie getroffen wurde. Eine Wahl aus dem
   Profil steht **je Konto** da (`kydon.sensitive.consent.v1:<Konto>`): am
   selben Gerät geht sie nie in das Konto des Nächsten. Räumt der Nächste das
   Gerät mit «Alle Daten löschen», verschwindet sie mit dem Bestand — nur ein
   Widerruf, den der Server noch nicht hat, bleibt liegen und geht hinaus,
   sobald sich sein Konto dort wieder anmeldet. Ältere Einträge ohne Konto
   gehören dem Besitzer des Bestands; eine Einwilligung darunter, die der Server
   noch nicht hat, gilt nicht, und das Profil fragt neu.
   **Eine wartende Zusage löst nur einen Widerruf ab, von dem dieses Gerät wusste,
   als sie gegeben wurde** (`knew`: der Zeitpunkt, den der Server zu ihm führt).
   Steht dort ein anderer, gilt der Widerruf, und das Profil sagt es und fragt neu.
   Geschrieben wird nur gegen den eben gelesenen Stand; keine Geräteuhr entscheidet.
3. **Jeder Abgleich** (`resolveSensitiveConsent`) schickt eine offene Wahl
   zum Server und fragt dann `sensitive_consents`. Nur bei gültiger
   Einwilligung (aktuelle Fassung, nicht widerrufen) gehen die Felder mit.
   Sonst — nie gefragt, neue Fassung, keine Auskunft, fremder Bestand —
   vergleicht der Abgleich beide Seiten ohne sie (`athleteWithoutSensitive`)
   und lässt sie dort, wo sie stehen: **was ein Gerät nicht senden darf, darf
   es auch nie löschen.** Es schickt keine eigenen, holt keine fremden, und
   schreibt es einen Eintrag, der dort welche trägt, gehen genau diese
   unverändert mit zurück (`keepHidden`, `Run.withHidden`).
4. **Widerruf** im eigenen Bestand: der nächste Abgleich schreibt Dokument und
   Tagebuchzeilen ohne die Angaben neu, liest nach und hält fest, dass geräumt
   ist; das Gerät behält sie. Geräumt wird **je Widerruf einmal**, nicht je
   Gerät (`sensitive_consents.cleared_withdrawal`): sonst löschte ein zweites
   Gerät, was ein Trainer mit eigener Einwilligung danach eingetragen hat. Bis
   der Server alles bestätigt hat, gilt der Lauf als gescheitert, und das Profil
   sagt statt «Alles abgeglichen», dass der Widerruf noch nicht ganz umgesetzt
   ist (`removalOpen`). **Einwilligung:** der
   nächste Abgleich liest jeden Athleten neu und holt oder schickt, was fehlt.
   Mit welcher Regel zuletzt verglichen wurde, steht je Athlet im gemeinsamen
   Stand (`DocumentBase.sensitive`).
5. **Profil → Daten:** Stand, Einwilligen, Widerrufen; danach sofortiger
   Abgleich (sofern er nicht ausgeschaltet ist).

## Nachweis

Tabelle `sensitive_consents` (Migration `20261013100000`, RLS: nur eigene
Zeile, kein Löschen durch Clients, Kaskade mit dem Konto): Fassung, Rolle,
Zeitpunkt, Altersbestätigung, Widerruf. Neue Textfassung →
`SENSITIVE_CONSENT_VERSION` anheben; dann gilt die alte als nicht erteilt.

## Grenzen

- «Abmelden und Gerät leeren» entfernt alles, auch einen Widerruf, den der
  Server noch nicht hat (ohne Netz widerrufen, sofort geleert). Er muss dann im
  Profil wiederholt werden; ob das Leeren vorher darauf hinweisen soll, ist offen.
- Freitexte (Notizen, «Einschränkungen») werden nicht gefiltert; was jemand
  dort schreibt, entscheidet er selbst.
- Zwei Geräte desselben Kontos mit unterschiedlichem Wissensstand gleichen
  sich beim nächsten Lauf an, weil der Server die Wahrheit ist.
- In einem Trainerteam entscheidet die Einwilligung des jeweils
  abgleichenden Trainers, was SEIN Gerät sendet und bekommt. Ohne sie sieht er
  die Angaben nicht und löscht sie nicht; sein Widerruf räumt nur sein eigenes
  Konto, nicht den Bestand des Teaminhabers.
- Ein Tag im Tagebuch und ein Körperwert sind Datumsfächer: löscht jemand ohne
  Einwilligung den Tag, bleibt auf dem Server ein Rest nur mit den
  gesundheitsnahen Angaben. Einen Termin, eine Einheit, einen Plan oder einen
  ganzen Athleten löscht er mit allem, was daran hängt.
- Was ein Trainer vor seinem Widerruf schon bekommen hat, bleibt auf seinem
  Gerät, und verlässt er danach das Team, auch in der Sicherung des
  Ungesendeten: das Gerät kann eigene und erhaltene Angaben dann nicht mehr
  unterscheiden.
- Wer in einem Team arbeitet und widerruft: sein eigenes Konto wird erst
  geräumt, wenn das Gerät wieder mit dem eigenen Bestand arbeitet. Bis dahin
  steht das im Profil.
- Ein Athlet wurde anderswo gelöscht, und hier liegen Angaben, die nie im Konto
  waren: das Gerät entfernt ihn, hebt sie aber in der Sicherung des
  Ungesendeten auf und meldet es (Profil → Daten).
- Schrieb ein Gerät während eines Widerrufs noch mit Einwilligung und führte
  danach ein anderes, berechtigtes Gerät dasselbe Dokument weiter, lassen sich
  die Reste nicht mehr zuordnen und bleiben stehen.
- Die Migrationen (`20261013100000`, `20261222130000`) müssen live eingespielt werden
  (`supabase/einspielen/offene_migrationen.sql`). Bis dahin gehen die Felder
  bei niemandem mit.
