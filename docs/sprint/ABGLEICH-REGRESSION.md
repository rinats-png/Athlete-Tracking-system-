# Dauerhafte Prüffälle zu den offenen Abgleichfehlern

Stand 22.12.2026, geprüft wurde der Stand vor den Korrekturen (Bau aus `aac2f64`)
gegen den echten lokalen Supabase-Stack. Jeder Lauf steht zweimal gleich.
Dritter Lauf am Stand von `cloud/integration` um 17 Uhr (`54f2dda3`): unverändert, 22 rot, 4 grün.
**Rot heisst hier: der Fehler ist nachgewiesen.** Grün nach der Korrektur ist ein
Nachweis für diesen Fall, keine Abnahme des Pakets.

## Stand nach den Korrekturen: `cb6e54de` (`cloud/p0-gesamt`)

Echter lokaler Stack, Migration `20261222130000_consent_cleared.sql` zweimal eingespielt, ohne Rollen-Migration.

| Umfang | Ergebnis |
|---|---|
| alle Regressionsfälle dieser Seite (F1–F4, Nr. 1–11, 250 Athleten, 21a–c) | grün, je 2 Läufe |
| 20 bis 22 samt 20b, 20c, 20d, 21b | grün, je 2 Läufe |
| 01 bis 19 | grün, je 2 Läufe |
| Bruchfälle W1 bis W5, B1 bis B7 | grün, je 2 Läufe |
| B8 (250 Athleten, Kontowechsel) | grün, 1 Lauf |
| Gesundheitsschicht G1 bis G8 (`gesundheit`) | **rot**, je 2 Läufe, siehe `ABGLEICH-REAL.md` |

B3 war zuerst rot, weil der Prüffall auf einen Bildschirmwechsel wartete, den die App absichtlich verhindert;
gezählt sind die Läufe nach der Berichtigung. Auf `cb6e54de` nicht geprüft: Betrieb ohne die Spalte.

**Am Stand `454a270f` zusätzlich nachgewiesen, je 2 Läufe rot:** `zuordnung` Z1 (offene Messung für Bea, ein anderes Gerät
löscht Bea: der Wert steht danach bei Ada, auf dem Gerät und im Konto) und `gesundheit` G6b (Widerruf und neue Einwilligung
mit zweitem Gerät: die alten Befunde kommen überall zurück).

**Stand `f429ba7b`, mit Spalte `cleared_withdrawal`, je 2 Läufe:**

| Fälle | Ergebnis |
|---|---|
| `zuordnung` Z1 Messung, Z2 Tagebuch, Z3 Satzprotokoll, Z4 laufende Einheit mit Neuladen | grün |
| `gesundheit` G1, G2, G3, G4, G5b, G6, G6b, G8 | grün |
| `gesundheit` G5 (Widerruf, während ein zweites Gerät schreibt), G7 (Widerruf bei nachgehender Uhr) | **rot** |
| `fremdes-konto` FP1, A mit eigenem Kalender-Abo | grün |
| `fremdes-konto` FP1, A ohne Abo: 24 Termine von A stehen im Abo von B | **rot** |
| `fremdes-konto` FP2: der wartende KI-Widerruf von A trifft B, bei A kommt er nie an | **rot** |
| Bruchfälle (46 Durchgänge), Regression (52 Durchgänge) | grün |

FP1 legt das Abo unmittelbar in der Datenbank an, weil die Adresse `https` verlangt; das Einschalten über die Oberfläche
und die Function `calendar-feed` sind lokal nicht geprüft.

**Stand `686e7b45`, Gesundheitsschicht, ohne die Migration `20261222140000`:** G1, G2, G3, G5, G5b, G6, G6b, G7, G8 je 2 Läufe
grün. G4 war zuerst rot, weil der Fall eine Neufassung der Einwilligungen bei jeder Löschung voraussetzte; berichtigt, grün.
Neue Angriffe (`gesundheit-angriffe`), bisher je 1 Lauf: G10 und G10b (Uhr eine Stunde vor), G11 und G11b (drei Geräte),
G12 (Widerruf ohne Netz, ab- und angemeldet), G13 (1103 Zeilen), G14 und G14b (alte App daneben) grün.

- **G9 rot:** Wird eine ganze Person gelöscht, bleiben ihre verschlüsselten Zeilen samt Inhalt in `health_entries` stehen.
- **G15 rot:** Zwei Befunde desselben Werts am selben Tag: der Papierkorb löscht den anderen (`LabPanel.tsx`, die Zeile sucht
  sich ihren Eintrag über die Stelle in einer zweiten, anders sortierten Liste).
- Abmelden auf einem Gerät meldet das Konto auf allen Geräten ab (`auth.ts`, `signOut()` ohne `scope`); nichts geht verloren.

**Stand `432744e0`, T3 und T5** (`tests/real/konto-loeschen.real.ts`), je 2 Läufe grün, ohne die Migration `20261222150000` (zurückgestellt und aus dem
Teststack wieder entfernt; der erste Lauf von T5, T5c und T3 noch mit ihr):

- T5 B löscht sein Konto vor dem Bestand von A: was A nie abgeglichen hat (Messung und Laborwert), bleibt auf dem Gerät und kommt nach As Anmeldung auf dem
  Server an. T5b hatte B einen eigenen Bestand begonnen, bleibt As Sicherung vollständig liegen; A muss sie selbst zurückspielen. T5c wer allein auf
  dem Gerät ist, hinterlässt nichts. Von B bleibt nie etwas.
- T3 Export und Athletendatei vor fremdem Bestand tragen keine Laborwerte; As eigene Dateien schon.
- Grenze: die Edge Function `delete-account` läuft im Teststack nicht. Der Prüffall macht ihre Schritte an der echten Datenbank
  (Kennung aus dem geprüften Schlüssel, `delete_account_data`, Anmeldekonto); das Beenden von Abos ist damit nicht geprüft.

**Gelöschte Person aus einer Sicherung, am selben Stand** (`gesundheit-person.real.ts`; die Nummern P2, P3, P10 sind die der Fremdprüfung):

- Grün, 2 Läufe: P5 ohne Widerruf zurückgeholt, die Laborwerte sind auf Gerät, Server und zweitem Gerät wieder da.
- **Rot, 3 von 3: P6 (P2)** über 90 Tage nach dem Löschen auf einem neuen Gerät. Die widerrufene Einwilligung gilt wieder, auch auf dem Gerät, das widerrufen
  hat, und die widerrufenen Laborwerte stehen wieder auf dem Server. Es heilt nicht.
- **Rot, 4 von 4: P7 ohne Phrase (P3).** Heilt, sobald das widerrufende Gerät abgleicht.
- **P7 mit Phrase (P10):** mit der Migration rot, 2 von 2; ohne sie grün, 2 von 2. Heilt ebenso.

**Stand `26c1cce9`, gelöschte Person** (`tests/real/gesundheit-person.real.ts`), ohne und mit der Migration `20261222150000` je 2 Läufe:

- Grün: G9. P1 Gerät 2 führt Bea noch, seine Schicht schreibt sie nicht wieder hin. P1b dasselbe mit einem ohne Netz eingetragenen Befund: er kommt
  nicht zurück und liegt auf Gerät 2 in der Sicherung nicht gesendeter Einträge (mit der Migration geprüft); eine Entscheidung wird nicht verlangt.
  P2 gelöscht ohne Netz, Kontowechsel: B unberührt, Beas Zeilen gehen, sobald A wieder da ist. P3 die alte App (`15001be0`) schickt Bea wieder
  hinauf (4 Zeilen): beim nächsten Start räumt das neue Gerät von selbst. P4 die alte App löscht: mit der Migration sofort weg, ohne sie erst durch das
  neue Gerät. Adas Zeilen bleiben überall.
- Migration zweimal eingespielt; Richtlinien, RLS und Rechte aller Tabellen vorher und nachher gleich. Direkt in der Datenbank nachgestellt: ein
  Fremder löscht nichts; löscht ein Mitglied im Team, bleiben die Zeilen des Inhabers stehen, bis dessen App räumt; Löschvermerke bleiben.
- Rot: G15 (ohne die Migration 1 Lauf), in diesem Stand nicht geändert.
- Nicht geprüft: eine gelöschte Person aus einer Sicherung zurückholen.

**Stand `26c1cce9`, voller Satz (1 Lauf):** Bruchfälle und Regression mit RLS 56, 01 bis 22 39, alle grün. Gesundheit, altes Fenster, Kontowechsel und Zuordnung:
47 grün, 5 übersprungen (brauchen die Weiche), rot E3, G15 und W4 wie bekannt. Die Migration `20261222150000` war anfangs eingespielt und wurde
während der Regression entfernt.

**Stand `69ebc18d` («Kennung je Zusage»), voller Satz, je 1 Lauf ohne und mit `20261222150000`, jeder von Anfang an:**
Bruchfälle und Regression mit RLS 56, 01 bis 22 39, in beiden Läufen alle grün. Die Rechte vor und nach dem zweimaligen Einspielen sind gleich.
Gesundheit, Kontowechsel, Zuordnung und Kontolöschung: 63 grün, 8 rot, in beiden Läufen dieselben:

- G15 und W4: bekannte offene Fehler, Korrektur kommt später.
- W1 und W2 (fünf Fälle): kein Fehler der App. Der Prüffall erwartete, dass die neue Zusage ohne Rückfrage gilt. Nach der
  neuen Regel ist sie unklar, wenn das Gerät vom Widerruf nichts wusste. Der Prüffall verlangt jetzt: Der Befund wartet auf
  dem Gerät, wird nicht angezeigt und nicht gesendet, und nach dem «Ja» gelten Zusage und Befund, auch bei verlorener Antwort.
  Angepasst 6 von 6 grün (1 Lauf, mit der Migration).

Fälle mit alter App (E6, E7, E8, G14, G14b, P3, P4): im vollen Satz 7 von 7 rot, aber wegen des Aufbaus. Das Gerät bekam den Bestand der
neuen Fassung, und die alte App nahm ihn nicht an. Der Prüffall aktualisiert jetzt eines von zwei alten Geräten, wie bei einer
Auslieferung. Danach 7 von 7 grün, je 1 Lauf ohne und mit der Migration. Als alte App dient ein Zwischenstand mit Schema 51, nicht die heute ausgelieferte Fassung.

**Stand `1a5a718f` (Abschrift beim Trainer kürzen), `tests/real/abschrift.real.ts`, ohne die Migration (erster Lauf von S1 bis S5 mit ihr):**
Der Trainer liest an der Schnittstelle und entschlüsselt mit seinem Schlüssel. S1 bis S5 und S6, S7 (alte App) je 2 Läufe grün.

| Fall | Ergebnis |
|---|---|
| S1 Löschung mit Netz | der Befund ist weg, ein neuer und ein geänderter gehen nicht mit hinaus, auch nicht unterwegs; das Datum bleibt |
| S2 Löschung ohne Netz | wird beim nächsten Start mit Netz nachgeholt |
| S3, S4 Löschung auf Gerät 2 | wirkt sofort; kommt Gerät 2 nicht an die Freigabe, kürzt Gerät 1 |
| S5 anderes Konto auf dem Gerät | dessen Freigabe bleibt, die eigene wird später gekürzt |
| S6 Freigabe stammt von der alten App | nicht kürzbar, die Freigabe endet, die App sagt es |
| S7 Löschung in der alten App | das neue Gerät kürzt beim Abgleich |

Gegenprobe am Vorgänger `69ebc18d`: S1, S2 und S3 rot, der gelöschte Befund bleibt lesbar.
Typprüfung und `npm run security` ohne Fehler.

**Stand `92a348e4`, voller Satz:** Bruchfälle 46, Regression mit RLS 66, 01 bis 22 78, alle grün (je 2 Läufe). Gesundheit 1 Lauf: 20 grün, 2 übersprungen,
rot G9, G15, W1, W2 (Anfrage 5), W4 und W7 wie erwartet.

**Stand `15001be0`, Eintreffzeit je Kategorie und Entzug der Freigabe** (`tests/real/freigabe-entzug.real.ts`, `gesundheit-widerruf.real.ts`):

- Grün, je 2 Läufe: W1, W7, W2 an Anfrage 5 (Anfragen 4, 6, 7 und 8 je 1 Lauf). E1 nach dem Widerruf liest der Trainer weder in der App noch mit
  seinem Schlüssel direkt an der Schnittstelle etwas. E2 Widerruf ohne Netz mit Kontowechsel: B behält die eigene Freigabe, die von A geht,
  sobald A wieder angemeldet ist; bis dahin steht sie. E4 zwei Geräte. E5 die Zyklusphase geht nicht mit. E6 Widerruf auf der alten App:
  das neue Gerät zieht die Freigabe zurück, sobald es abgleicht.
- **Rot, 2 von 2: E3 mit einer Geräteuhr, die 1 h vorgeht.** Widerrufen, neu eingewilligt, neu freigegeben: beim nächsten Start ist die neue
  Freigabe weg. `mustRetract` vergleicht `updated_at` (Serveruhr) mit `withdrawnAt` (Geräteuhr). Mit richtiger und mit nachgehender Uhr grün.
- **Rot, 3 von 3: E7 mit einer alten App daneben.** Sie ändert den Trainingsumsatz und lässt die Eintreffzeit weg; eine neue Zusage, die ein
  neues Gerät ohne Netz erteilt hat, gilt danach als widerrufen. Ein dort neu eingetragener Befund wird vom Gerät gelöscht (1 Lauf).
  Entschieden: beheben mit einer Kennung je Zusage. Der Fall erwartet jetzt: nichts verloren, nichts ungefragt gesendet.
- **Rot, 1 von 1: E8.** Die alte App mit einer Uhr, die 1 h nachgeht, widerruft und willigt neu ein: die Freigabe von vor dem Widerruf
  bleibt stehen, der Trainer liest weiter. Dieselbe Ursache wie E3.
- W4 rot (1 Lauf), dort nicht behoben. G14 und G14b mit `92a348e4` als alter App grün (1 Lauf).

**Stand `92a348e4`, Tor für ausgehende Schreibaufrufe** (mit den Migrationen `consent_cleared` und `20261222140000`), je 2 Läufe grün:

- FP1 mit und ohne eigenes Abo, FP2 (der Widerruf erreicht A nach der Rückkehr, B bleibt unberührt), Z1 bis Z4 (1 Lauf).
- F1 altes Fenster von A, angemeldet ist B: Freigabe und neue Phrase treffen niemanden. F2 Teambeitritt ebenso. F3 (FP11) der Plan
  bleibt angeboten und liegt als Sicherung da. F4 B sieht die Laborwerte von A nicht, sie bleiben auf Gerät und Server unverändert.
- Gegenprobe N1 bis N3 im eigenen Konto, gleich nach dem Anmelden und mit abgelaufenem Anmeldeschlüssel: Freigabe, Entzug, neue Phrase,
  Planannahme, Kalender-Abo, KI-Widerruf, Rolle und Teambeitritt gehen durch.
- Kontrolle: F1, F2 und F3 sind an `686e7b45` rot (Freigabe bei B, Zeilen von B gelöscht, B im Team, Plan angenommen).
- Grenze: Die Rolle lässt sich im alten Fenster nicht bedienen, der Schalter ist dort nicht mehr da. Über die Oberfläche ist
  dieser Weg also nicht prüfbar; das Tor dafür belegt nur `tests/ausgehend.spec.ts`.

**`686e7b45` mit der Migration `20261222140000`** (zweimal eingespielt, RLS und vier Richtlinien unverändert): G1 bis G8, G10 bis G14b je 2 Läufe
grün, G9 und G15 je 2 Läufe rot; ohne sie dasselbe Bild. **`f429ba7b` ohne die Spalte `cleared_withdrawal`:** Bruchfälle 44 grün, 2 übersprungen;
Regression 50 grün, Nr. 4 «Widerruf des Inhabers» 2 mal rot wie erwartet; 01 bis 22 78 von 78 grün.

**Funde der Fremdprüfung an `686e7b45` am echten Stack nachgestellt** (`gesundheit-widerruf`, je 1 Lauf, ohne die Migration `20261222140000`):

- **W1 rot:** Neue Zusage und neuer Befund auf einem neuen Gerät gehen verloren, wenn Gerät 1 danach nur den Trainingsumsatz ändert.
- **W2 rot an genau einer Stelle:** Geht die Antwort auf die 5. gezählte Anfrage des Laufs verloren (Schreiben der Einwilligungen),
  gelten Zusage und Befund danach als widerrufen. An den Stellen 4, 6, 7 und 8 grün.
- **W4 rot:** Nach der neuen Phrase schreibt das zweite Gerät vier Zeilen mit dem alten Schlüssel in das geleerte Konto.
  Auf dem Gerät selbst geht nichts verloren.
- **W7 rot:** Nach dem Widerruf bleibt die Abschrift in `health_shares`, der Trainer liest den Befund weiter, und beim Athleten fehlt
  die Zeile zum Zurückziehen. Geprüft mit zwei Konten und echter Freigabe.

### Stand `aaad00fd` (Schema 53): voller Satz ohne und mit Migration

Echter lokaler Stack, je ein Lauf. «Mit»: Migration `20261222150000`, zweimal eingespielt.

| Teil | ohne | mit |
|---|---|---|
| Gesundheit, Zusage, Freigabe, Abschrift, Kontolöschung, fremdes Konto | 78 grün, 1 rot (W4) | 78 grün, 1 rot (W4) |
| Alte App mit Schema 51 | 9 von 9 | 9 von 9 |
| Abmelden, Widerruf, Regression, Zugriffsrechte | 56 von 56 | 56 von 56 |
| Abgleich | 39 von 39 | 39 von 39 |

W4 ist bekannt offen. Zwei Abgleichfälle ohne Migration sind nach einem Neustart der Maschine nachgeholt.
**G15 ist hier grün**, auf `69ebc18d` und `1a5a718f` war er rot.
Typprüfung und `npm run security` ohne Fehler.

Nachtrag zu `1a5a718f` ohne Migration: 58 grün, rot nur G15 und W4; alte App mit Schema 51 7 von 7 grün.

**Kontolöschung mit der echten Edge Function `delete-account`** (lokal gestartet, `REAL_EDGE=1`):
T3, T5, T5b, T5c, D1, D2, D3 grün. D1: gelöscht wird nur, wem der Anmeldeschlüssel gehört; eine fremde
Kennung in der Anfrage wirkt nicht. D2: lässt sich ein laufendes Abo nicht beenden, wird nichts gelöscht.
D3: geht die Antwort verloren, behauptet die App nichts Falsches. Im Sicherheitsprotokoll bleibt die
Kennung mit Absicht 365 Tage (`docs/sicherheit.md`). Ungeprüft: das Beenden eines Abos bei Stripe
(kein Schlüssel im lokalen Stack).

**Alte App `fcb5f5c8` (Schema 42)** statt Schema 51, Aufruf mit `REAL_ALT_BAUM`:

| Fall | Ergebnis | Bedeutung |
|---|---|---|
| E7, G14, G14b | grün (1 Lauf) | das neue Gerät verliert nichts und schickt nichts ungefragt |
| E6, E8, S7 | rot (2 von 2) | die alte App schickt den Widerruf oder die Löschung nie; das neue Gerät kann es nicht wissen |
| A2 | grün (2 Läufe) | Widerruf mit nachgehender Uhr, dann aktualisiert: er gilt, auch auf dem Server |
| **A1** | **rot (2 von 2)** | Befund in der alten App gelöscht, dann aktualisiert: **er kommt zurück** |
| **A3** | **rot (2 von 2)** | in der alten App widerrufen, während ein neues Gerät freigab, dann aktualisiert: **Befunde und Einwilligung kommen zurück**, die Freigabe bleibt |
| P3, P4 | nicht prüfbar | der Aufbau findet «Athlet hinzufügen» in der alten Fassung nicht |

Was ein Mensch erlebt, der die alte und die neue App nebeneinander nutzt:

- **E6:** Das neue Gerät hat freigegeben, das alte hat seither nicht abgeglichen. Er widerruft im alten: dort
  sind die Laborwerte weg, der Abgleich meldet sich fertig, und die Einwilligung steht wieder auf erteilt. Auf
  dem neuen Gerät stehen die Werte weiter, und der Trainer liest weiter mit.
- **E8:** Geht die Uhr des alten Geräts nach und er widerruft und willigt dort neu ein, erfährt kein anderes
  Gerät davon: die Werte stehen auf dem neuen Gerät weiter, und der Trainer liest weiter über die Freigabe
  von vor dem Widerruf.
- **S7:** Er löscht in der alten App einen einzelnen Befund, dort ist er weg; auf dem neuen Gerät und beim
  Trainer steht er weiter. Das braucht keine besondere Lage, es trifft jede einzelne Löschung nach dem ersten
  Abgleich.

Gegenprobe **E6b**, grün (1 Lauf): Hat das alte Gerät nach der Freigabe schon einmal abgeglichen und die Uhr
stimmt, kommt sein Widerruf an, die Werte gehen auf dem neuen Gerät und die Freigabe endet. Ein Widerruf in
der alten App ist also nicht immer wirkungslos, einzelne Löschungen sind es.

In den drei roten Fällen hilft nur, auf dem neuen Gerät selbst zu widerrufen oder zu löschen. Die neue App
allein kann das nicht beheben, solange die alte Fassung weiterläuft.

Ursache in der alten Fassung, an den entschlüsselten Serverzeilen nachgesehen: ihr Abgleich holt nur, was
seit dem letzten Lauf neu ist, und sucht nur darin nach Gelöschtem. Eine einzeln gelöschte Zeile findet er
so nie, meldet aber «fertig». Einen Widerruf überschreibt er mit der Einwilligungszeile eines anderen Geräts.
Die neue App verwirft beim ersten Lauf den alten Merkstand (`healthRun.ts`) und holt alles, was hier fehlt.

Ansatz, nicht gebaut: der alte Merkstand trägt den Zeitpunkt des letzten Laufs (`at`). Zeilen, die davor
geschrieben wurden und hier fehlen, sind wahrscheinlich hier gelöscht. Sicher ist das nicht (nicht lesbare
Zeilen; Zeilen, die ein anderes Gerät während des letzten Laufs schrieb). Deshalb zurückhalten und einmal
fragen, nicht still löschen.

Grenze des Aufbaus: ein zweites Gerät mit der alten Fassung übernimmt den Kontostand nicht, weil jede
erste Person dort dieselbe Kennung trägt. Der Prüfstand überträgt ihm deshalb Bestand und Merkstand des
ersten Geräts. Bei A1 und A2 ist nur ein Gerät beteiligt, dort gilt die Einschränkung nicht.

### Stand `bea652ef`: Gesundheit, Konten, Regression

Je ein Lauf am echten Stack.

| Teil | Ergebnis |
|---|---|
| gelöschte Personen, mit Migration `20261222150000` | 10 von 10 |
| Gesundheit und Konten, ohne Migration | 76 grün, 3 rot: W4 (dort bekannt offen), E5, Z4 |
| Regression und Abmelden, ohne Migration | 49 von 49 |

E5 und Z4 waren rot, weil eine gewollte Änderung die alte Erwartung ersetzt hat. Nachgezogen, danach je 2 von 2:

- **E5:** `253954c2` fragt die Zyklusphase am Laborbefund nur noch mit der Einwilligung für den Zyklus ab. Der Fall
  erteilt sie jetzt zuerst; geprüft wird weiter, dass die Phase nicht an den Trainer geht.
- **Z4:** `afc8d4f5` (Z1, Z8) merkt sich über das Neuladen hinweg, wer verschwunden ist. Der Hinweis nennt Bea
  jetzt beim Namen, statt zu sagen, es sei nicht mehr zu erkennen. Die Einheit lag vorher wie nachher in der
  Sicherung und nicht bei Ada.

### Stand `3e8bc32d`: A1 und A3 mit der wirklichen alten App

Alte App `fcb5f5c8` (Schema 42), dann dasselbe Gerät mit der neuen, am echten Stack
(`tests/real/alte-app.real.ts`; mehrere Läufe mit gleichem Ergebnis). Alle vier Antworten tun, was sie sagen.

| Fall | zurückgehalten, solange niemand antwortet | nach der Antwort |
|---|---|---|
| A1 «Wiederherstellen» | auf dem Gerät nur 52, die Frage steht da, Server unverändert 48 und 52; ein zweiter Abgleich ändert nichts | 48 und 52 auf Gerät, Server und einem frischen Gerät; keine Frage mehr |
| A1 «Endgültig löschen» | ebenso | nur 52, überall |
| A3 «Ja, sie gilt», dann «Wiederherstellen» | nichts angezeigt, Einwilligung gilt hier nicht, nur die Frage nach der Einwilligung | nach «Ja» fragt die App nach den Einträgen, dann 48 und 52 auf beiden Geräten |
| A3 «Nein, löschen» | ebenso | nichts mehr auf beiden Geräten und dem Server, Widerruf gilt überall |

**Was der Trainer liest:**

- **A1:** Vor dem Aktualisieren las er 48 und 52, denn die alte App nimmt Gelöschtes nicht aus der Abschrift.
  Solange die Frage offen ist, bleibt das so; Neues kommt nicht dazu. «Endgültig löschen» beendet die ganze
  Freigabe, auch für 52, und die App sagt es: Zu Freigaben der alten App ist nicht vermerkt, was darin steht,
  also lässt sich die Abschrift nicht kürzen.
- **A3:** Vor dem Aktualisieren las er 48 und 52. Mit dem ersten Abgleich der neuen App endet die Freigabe, noch
  ehe jemand antwortet, und die App sagt es. Sie bleibt auch nach «Ja, sie gilt» beendet: neu freigeben muss der
  Mensch.

Beides ist so gewollt (Koordination, 23.12.2026). Der Wortlaut der Hinweise, am Bildschirm geprüft:

- A3, vor der Antwort, nach dem Neuladen und nach der Antwort: «Laborwerte an (Name): Die App hat diese Freigabe
  zurückgezogen, weil unklar ist, ob die Einwilligung dahinter noch gilt. Du kannst neu freigeben.»
- A1: «Laborwerte an (Name): Du hast einen Eintrag gelöscht. Die App konnte ihn nicht einzeln aus der Abschrift
  nehmen und hat darum die ganze Freigabe zurückgezogen. Du kannst neu freigeben.»

Drei Lücken am Hinweis, an `3e8bc32d` je 2 von 2 rot. Die Fälle stehen in `tests/real/freigabe-hinweis.real.ts`
bereit:

| Fall | Was geschieht | Ursache |
|---|---|---|
| H1 ohne Netz neu geladen (H1 bis H3 behoben mit `29827aa3`) | der Hinweis fehlt | `SharePanel` zeigt ohne Verbindung zum Konto gar nichts (`ready === 'off'`) |
| H2 Name noch nicht geladen | es steht «Trainerkonto ohne Namen» da | der Ersatztext gilt auch, solange die Liste der Trainer noch unterwegs ist |
| H3 Gesundheitsbereich zu, weil das Alter nicht passt | der Hinweis fehlt, solange keine andere Freigabe läuft | `SharePanel revokeOnly` zeigt ohne laufende Freigabe nichts. Nach dem Code trifft das auch zu, wenn die Stufe endete (nicht gemessen) |

Entschieden: Der Name wird nicht auf dem Gerät vermerkt. Ohne Netz oder solange er lädt, steht «ein
Trainerkonto» da; H1 und H2 verlangen das jetzt. «Trainerkonto ohne Namen» darf nur stehen, wenn der Server
wirklich keinen kennt; das prüft H4 und ist schon grün.

A2 (nachgehende Uhr) braucht weiter keine Frage: der Widerruf gilt sofort überall.

### Stand `3e8bc32d`: voller Satz

Je ein Lauf am echten Stack, «Migration» ist `20261222150000`.

| Teil | ohne Migration | mit Migration |
|---|---|---|
| Gesundheit und Konten (mit W4) | 79 von 79 | 79 von 79 |
| Regression, Abmelden, Rechte | 56 von 56 | 56 von 56 |
| Abgleich | 39 von 39 | 39 von 39 |
| alte App Schema 51 daneben | nicht gelaufen | 10 von 10 |
| alte App Schema 42 daneben | nicht gelaufen | 10 grün, 3 rot: E6, E8, S7 |

E6, E8 und S7 sind bekannt: die alte App (Schema 42) sendet den Widerruf oder die Löschung nicht, also kann keine
neue App davon wissen. Bei Schema 51 sind alle drei grün. Abhilfe ist die Ablösung der alten App.

### Stand `a712348c`: neue Einwilligung aus der alten App nach einem Widerruf (N1)

Entschieden ist: Bei einer Zusage der alten App, die ein fremder Widerruf nicht kennt, wird immer gefragt. Gemessen
mit der wirklichen alten App, je ein Lauf. A1, A2 und A3 sind an diesem Stand ebenfalls grün (je ein Lauf).
Typprüfung und `npm run security` ohne Fehler.

| Fall | Ergebnis |
|---|---|
| A4 neues Gerät widerruft, alte App übernimmt es und willigt neu ein | eine Frage; bis dahin gilt und erscheint nichts. «Ja»: Befund auf beiden Geräten, das alte fragt nach dem Aktualisieren nicht noch einmal. «Nein»: überall weg |
| A5 beide Reihenfolgen, Uhr der alten App richtig oder 30 Minuten vor | Frage auf dem neuen Gerät, der Befund bleibt; nach «Ja» gilt es überall |
| A5 beide Reihenfolgen, Uhr der alten App **30 Minuten nach** | die alte App schickt weder Einwilligung noch Befund hinaus, meldet aber «fertig». Auf dem neuen Gerät gilt bis dahin der Widerruf, ohne Frage. Nach dem Aktualisieren des alten Geräts kommt die Frage, der Befund ist noch da, nach «Ja» gilt es überall |

Im letzten Fall ist nichts verloren, solange das alte Gerät irgendwann aktualisiert wird. Dass die alte App den
Befund nicht sendet, lässt sich in ihr nicht mehr ändern.

### Stand `a712348c`: voller Satz

Je ein Lauf, Stand 05:10 UTC.

| Teil | ohne Migration | mit Migration |
|---|---|---|
| Gesundheit und Konten (mit W4) | 79 von 79 | 79 von 79 |
| Regression, Abmelden, Rechte | 56 von 56 | abgebrochen, neuer Stand |
| Abgleich | 39 von 39 | nicht gelaufen, neuer Stand |
| alte App Schema 51 daneben | nicht gelaufen | 10 von 10 |
| alte App Schema 42 daneben | nicht gelaufen | 5 grün, 3 rot: E6, E8, S7 (wie an `3e8bc32d`); A1 bis A3 siehe oben |

### Stand `a2b83a05`: Hinweis auf beendete Freigaben, Schemanummer in jeder Anfrage

- **H1, H2, H3 behoben**, H4 grün, je 2 Läufe. Ohne Netz und solange der Name lädt, steht «ein Trainerkonto» da.
- **«kydon-schema/53» kommt durch** (`tests/real/kopfzeile.real.ts`, je 2 Läufe, im Browser ohne abgefangene
  Anfragen, also mit echter Voranfrage):

| Weg | Ergebnis |
|---|---|
| K1 App durch die lokale Schnittstelle: Anmeldung, Daten, `delete-account` | jede Anfrage trägt die Nummer, keine scheitert an der Freigabe |
| K2 PostgREST unmittelbar | lässt den Kopf zu und hat ihn erhalten |
| K2 Anmeldedienst unmittelbar | lässt den Kopf zu |
| K3 `delete-account`, `create-checkout`, `billing-portal`, `change-plan`, `phrase` unmittelbar, Stand `a2b83a05` | alle fünf laufen und weisen eine ungültige Anmeldung ab (401) |
| K3 dieselben fünf, Stand davor | **bei allen fünf bricht der Browser ab, ehe die Function läuft** |

In beiden Ständen gleich: ganz ohne Anmeldung antwortet jede mit 401, und eine fremde Herkunft erhält keine
Freigabe. K3 lief in einem Netz ohne Ausgang, mit Platzhaltern statt der Schlüssel für Bezahlen und Texte; was
die Functions **nach** einer gültigen Anmeldung tun, ist damit nicht geprüft.

Die lokale Schnittstelle beantwortet Voranfragen selbst und verdeckt den Fehler. Reicht der gehostete Dienst sie
an die Functions weiter, scheitern dort heute «Konto löschen», Bezahlen, Abo verwalten, Tarifwechsel und
Textvorschläge; gemessen ist das nicht.

### Stand `df2e758e`: voller Satz

Schlusslauf am 23.12., 05:00 bis 06:28 UTC, je **ein** Lauf. Alle Migrationen zweimal eingespielt. «Ohne» heisst nur ohne `20261222150000`.

| Teil | ohne Migration | mit Migration |
|---|---|---|
| Gesundheit, Konten, Hinweise (mit W4) | 83 von 83 | 82 von 83, siehe Z4 |
| Regression, Abmelden, Rechte, Kopfzeile | 57 von 57 | 57 von 57 |
| Abgleich | 39 von 39 | 39 von 39 |
| Schema 51 neben der neuen App | nicht gelaufen | 10 von 10 |
| Alte App (Schema 42) neben der neuen | nicht gelaufen | 18 von 21; rot E6, E8, S7 wie bekannt, A1 bis A6 grün |

**Z4 war ein Fehler des Prüffalls, nicht der App.** Er suchte den Hinweis nur im Hauptbereich; seit f0038e51 steht er im
Vollbild. Berichtigt und verschärft: Z1 bis Z4 danach 4 von 4. Übersprungen sind die Fälle, die einen besonderen Aufbau
brauchen und getrennt laufen.

Ohne die Spalte aus `20261222130000` läuft die App ebenfalls: Widerrufsfälle 11 von 11, ein Lauf.
Stripe, die Functions nach gültiger Anmeldung und der gehostete Dienst sind hier nicht geprüft.

### Edge Functions, unabhängig geprüft: `64c4bf0f` und `514f25d9`

Die Kopfzeilen-Behebung stammt aus einer anderen Sitzung. Lokale Edge-Runtime ohne Weg nach aussen, Platzhalter statt Schlüsseln, echter Browser.

| Prüfung | `64c4bf0f` (nur Köpfe) | `514f25d9` (zum Einspielen) |
|---|---|---|
| Stand von `main`, fünf Functions | Browser bricht bei allen ab | ebenso |
| danach | alle fünf antworten mit 401 ohne gültige Anmeldung, je 2 Läufe | ebenso, je 2 Läufe |
| Fremde Herkunft | bekommt keine Freigabe | ebenso |
| Prüffall `anfragekopf.spec.ts` | 7 von 7; ohne die Behebung 5 rot | nicht enthalten |

`phrase` bekommt die Behebung nur über `_shared/stripe.ts` und muss deshalb **mit ausgeliefert** werden. Nicht geprüft: Verhalten nach
gültiger Anmeldung, Stripe, gehosteter Dienst.

## Alte App-Fassungen: welche Geräte übrig bleiben, und ob der Server sie abweisen kann

Prüfung und Vorschlag, **nichts gebaut**; die Entscheidung liegt beim Betreiber. Anlass: E6, E8 und S7 oben.
Alte Fassung ist `fcb5f5c8` (Schema 42).

**Vorab:** Die alte App gleicht nur auf den Knopf «Jetzt abgleichen» ab, bei Messwerten wie bei
Gesundheitsangaben. Einzige Ausnahme: nach dem Gründen, Beitreten oder Verlassen eines Teams einmal von selbst
(nur Messwerte). Ein altes Gerät, das nur offen liegt, schadet dem Konto also nicht.

### Welche alten Geräte bleiben

| Gerät | Was geschieht |
|---|---|
| nie wieder online | kein Abgleich. Was dort ungesendet liegt, bleibt dort, auch ein Widerruf: eine Freigabe an den Trainer läuft weiter, bis sie auf einem anderen Gerät endet |
| wird online geöffnet | startet noch mit der alten Fassung aus dem Zwischenspeicher, fragt sofort nach der neuen und wird mit `cloud/umbau-fassungswechsel` im offenen Fenster abgelöst. Bis die neue geladen ist, lässt sich in der alten noch abgleichen |
| offline geöffnet, Netz kommt später | fragt beim Wiederkommen des Netzes, beim Zurückholen in den Vordergrund und stündlich |
| online, aber die neue Fassung lässt sich nicht laden (Speicher voll, App-Adresse gesperrt, Ladung bricht ab) | **bleibt alt und kann abgleichen, beliebig lange** |
| noch ältere Fassungen, ohne eigene Nachfrage nach Neuem (vor dem 07.10.2026) | hängen an der unregelmässigen Prüfung des Browsers |

Aus dem Code gelesen; die Ablösung selbst prüft `tests/fassungswechsel.spec.ts` auf dem genannten Zweig.
Ungeprüft: iPhone, installierte App, Firefox.

### Kann der Server alte Fassungen abweisen, ohne dass sie Daten verlieren?

**Ja, aber nur, wenn genau das Richtige abgewiesen wird.** Gemessen mit einer zweiten Schnittstelle am
lokalen Stack, die Anfragen ohne Fassungsangabe mit 426 beantwortet (`tests/real/abweisung.real.ts`,
`abweisung.sql`). V1 bis V3 je 2 Läufe, V4 1 Lauf. Am Stand `a2b83a05` wiederholt (alle 6 Fälle, 1 Lauf), diesmal
mit der Kennung aus `X-Client-Info`: die alte App nennt dort nur ihre Bibliothek und wird abgewiesen, die
aktualisierte kommt durch dieselbe Schnittstelle:

| Fall | Abgewiesen wird | Ergebnis |
|---|---|---|
| V1 neuer Befund, neue Messung | Lesen und Schreiben der drei Abgleichtabellen | beides bleibt auf dem Gerät, der Merkstand rückt nicht vor; nach dem Aktualisieren kommt alles an |
| V3 Widerruf in der Lage von E6 | Lesen und Schreiben | der Widerruf bleibt bestehen und gilt nach dem Aktualisieren auch auf dem Server. **Das behebt den Verlust aus E6 und A3 in dieser Lage** |
| V3 dieselbe Lage | **nur Schreiben** | **der Widerruf geht verloren**: die alte App hat die fremde Einwilligung schon übernommen, ehe sie abgewiesen wird |
| V4 Teamtrainer mit ungesendeter Messung | nur die drei Tabellen | die Messung bleibt |
| V4 dasselbe | **alles, auch `my_pool_owner`** | **die Messung ist weg**: ohne Antwort hält sich die alte App für aus dem Team ausgeschieden und leert das Gerät |
| V2 Befund gelöscht | Lesen und Schreiben | die alte App meldet nicht mehr «fertig». Nach dem Aktualisieren bleibt der Befund seit der Korrektur zu A1 auf dem Gerät weg; auf dem Server steht er noch, bis die Rückfrage beantwortet ist |

Grenzen:

- **Der Mensch erfährt den Grund nicht.** Im Gesundheitsprofil steht «Das hat nicht geklappt. Versuch es noch
  einmal.», beim Abgleich der Messwerte steht gar nichts. An den alten Texten lässt sich nichts mehr ändern.
- Bis zum Aktualisieren hat das Gerät keine Sicherung im Konto.
- S7 bleibt: eine einzelne Löschung kommt auch nach dem Aktualisieren nicht von selbst an (V2). E8 mit
  Abweisung ist nicht gemessen.

### Vorschlag

Weitergeführt in [KONZEPT-ALTE-FASSUNGEN.md](KONZEPT-ALTE-FASSUNGEN.md); dort gilt der neuere Stand.

1. **Die erste neue Fassung schickt mit jeder Anfrage ihre Schemanummer mit.** Erledigt mit `f8f91e45`:
   «kydon-schema/53» in `X-Client-Info`, kein eigener Kopf. Das ist die einzige Angabe, an der der Server alte Fassungen sicher erkennt; in `health_entries` steht keine Fassung.
   Fehlt sie bei der ersten Auslieferung, ist die Abweisung erst eine Fassung später möglich. Der Schritt ist
   klein, ändert für sich allein nichts und hält die Entscheidung offen.
2. **Die neue App versteht die Abweisung** und sagt «Bitte aktualisieren», damit es beim nächsten Mal nicht
   wieder stumm endet.
3. **Der Server weist erst später ab**, wenn die meisten Geräte abgelöst sind: eine Prüfung vor jeder Anfrage
   (`pgrst.db_pre_request`), Lesen **und** Schreiben, nur `athlete_documents`, `athlete_series` und
   `health_entries`. Nie `my_pool_owner`, Anmeldung, Konto löschen oder Freigabe zurückziehen.
4. Der Zeitpunkt ist eine Betreiberentscheidung. Wie viele Geräte noch alt sind, ist hier nicht bekannt.

Vor einer Umsetzung zu prüfen: ob der gehostete Dienst diese Einstellung zulässt und die Kopfzeile bis zur
Datenbank durchreicht (lokal beides ja), und die Edge Functions, die mit eigenem Schlüssel zugreifen. Die Kopfzeile ist kein Schutz gegen
Missbrauch; die Zugriffsrechte bleiben allein bei den RLS-Regeln.

## Stand vor den Korrekturen

Aufruf (Umgebung siehe `ABGLEICH-REAL.md`):
`npx playwright test -c tests/real/playwright.real.config.ts regression --fully-parallel --workers=3`

| Fehler | Datei | Heute | Schlussbedingung |
|---|---|---|---|
| F1, Szenario 21a und Entfernen aus dem Team | `regression-konto` | rot | kein Teambestand im eigenen Konto; ungesendete Messung nicht verloren; nach dem Entfernen keine Teamdaten auf dem Gerät |
| F2, Szenario 21b | `regression-konto` | rot | gelöschter Athlet ist weg, oder es wird gefragt |
| F3 (zwei Fälle), F4 | `regression-bestand` | rot | Löschungen und Testtage gehen nicht verloren |
| Nr. 1 (Lesen, Schreiben, zweiter Reiter) | `regression-konto` | rot | «Alle Daten löschen» verändert das Konto nicht |
| Nr. 2 und Zusatzfall `n2-heute` | `regression-konto` | rot | nichts von Konto A im Konto B |
| Nr. 3, 4, 5, 7 | `regression-bestand` | rot | siehe `GEGENPRUEFUNG-ABGLEICH.md` |
| Nr. 6 | `regression-konto` | rot | das geleerte Gerät bleibt leer |
| Nr. 8 | `regression-grenzen` | rot | ohne Einwilligung kein gesundheitsbezogener Merkstand in Anfrage oder Datenbank |
| Nr. 9 (Symptome, Schlaf) | `regression-grenzen` | rot | behalten, fragen oder sichern; die Produktentscheidung steht aus |
| Nr. 10 | `regression-konto` | rot | ungesendete Profiländerung weicht nicht still |
| Nr. 11, stilles Scheitern | `regression-grenzen` | rot | nach gescheiterten automatischen Läufen gibt es einen Hinweis |
| 250 Athleten nach der Einwilligung | `regression-grenzen` | rot | alle Zeitreihen kommen an |

Grün, als Gegenprobe oder Messung: 21c (drittes Konto auf demselben Gerät), Nr. 8 mit
Einwilligung, Nr. 11 ohne Datenverlust, Messung der Adresslänge.

## Neu gefunden

1. **Nr. 2 ist weiter als gedacht.** Auch die Zweitschrift des heutigen Stands trägt
   keinen Besitzer, wenn nach dem ersten Abgleich nichts mehr geändert wurde
   (`writeBackup` läuft nur bei einer Änderung des Bestands). Eine Korrektur, die nur
   alte Zweitschriften abfängt, genügt nicht.
2. **Ab 204 Athleten steht der Abgleich nach der Einwilligung dauerhaft.** Die Abfrage
   aller Zeitreihen nennt jede Kennung in der Adresse; bis 8185 Zeichen antwortet der
   lokale Dienst mit 200, ab 8224 mit 414. Verloren geht nichts. Ob der gehostete Dienst
   dieselbe Grenze hat, ist nicht geprüft.

## Nicht geprüft

- Der Zweig «Rückfrage statt Sicherung» bei Nr. 3.
- Verdacht: dieselbe lange Abfrage bei vielen neuen Athleten auf einem schon
  abgeglichenen Gerät.
- Verdacht: `trackEvent('insight_action')` sendet die Regel-Kennung eines Hinweises an
  die Statistik, abhängig nur von der Statistik-Einwilligung.

Einige Ausgangslagen werden direkt im Gerätespeicher gesetzt (Zweitschrift, Verlauf,
Speichergrenze, 249 Athleten). Das steht jeweils im Prüffall.
