# Prüfung der 57 Übungsvorschläge

Stand 22.12.2026. Geprüft: `uebungen/vorschlaege.json` auf `cloud/r-daten-bewegung` (`5ba2fb9`). KI-Prüfung, **keine medizinische und keine fachliche Freigabe**.
Maschinenlesbar: `uebungen-pruefung.json`.

## Ergebnis

| Urteil | Zahl |
|---|---|
| als Entwurf übernehmbar | 15 |
| nach Änderung | 36 |
| nicht übernehmen | 6 |

- **Dosierung:** Kein Vorschlag nennt Sätze, Wiederholungen oder Dauer. Es gibt also nichts zu prüfen, und so passt es zu Regel 11. Auch Zielgruppen stehen nicht darin, nur Altershinweise.
- **Ausführung in der Quelle:** bei 23 Vorschlägen ja, bei 9 teilweise, bei 11 nein, bei 14 war keine genannte Quelle einsehbar.
- **Doppelte:** Keine Übung gibt es schon im Übungsbestand (128) oder im Katalog des Trainingslogs. Verwandt, aber anders: Muschel und Seitschritte mit der Abduktoren-Maschine, Y-T-W mit Superman,
  Nadel einfädeln mit Open Book, Judogi-Klimmzug mit Klimmzug. Rang 20 fehlt in der Zählung.
- **Rechte:** Die Texte sind eigene Texte. Als Verweis taugen alle Quellen, als Textvorlage nur open-rehab-exercises (CC BY 4.0). wger und Open Exercise sind CC BY-SA, die Rechte bei free-exercise-db sind ungeklärt.
  Zwei Texte (2, 46) liegen zu nah an der Quelle, vier weitere (28, 38, 40, 48) möglicherweise. Bei 2 stand «nicht verglichen», bei den übrigen «kein Verdacht».

## Was vor jedem Einbau zu lösen ist

1. **Hinweise ohne Text.** `cervical_load`, `partner_contact`, `head_contact_fall` und `fall_from_height` kennt die App nicht (`lib.caution` in `src/i18n`). Die Anzeige zeigte statt der Warnung einen Schlüsselnamen.
   Gerade die gefährlicheren Übungen wären betroffen. Nötig sind Texte in 8 Sprachen. Ebenso fehlen die Gerätenamen `eq_partner`, `eq_mat`, `eq_plate`, `eq_heavy_bag`, `eq_climbing_rope`, `eq_neck_harness` und `eq_wrist_roller`.
2. **Aufsicht und Alter.** Das Feld `aufsicht` hat in der App kein Gegenstück. «Unter 18 nur im angeleiteten Training» ginge beim Einbau verloren.
3. **Schwangerschaft** kommt in keinem Vorschlag vor. Der britische Gesundheitsdienst rät von Aktivitäten mit Sturz- oder Stossgefahr ab, in der späteren Schwangerschaft auch von längerem Liegen auf dem Rücken (nhs.uk, «Exercise in pregnancy»).
   Betroffen: Partner-, Fall- und Rollübungen, Sprawl und Seilklettern; wegen der Rückenlage 9, 10, 36 und 37. Vorschlag: ein eigener Hinweis statt Einzeltexte.
4. **Ersatzvorschläge.** Die Warnung im README ist überholt: `ACCESSORY_ISOLATION` allein genügt in `substitutes()` nicht mehr. Offen ist dasselbe bei `CONDITIONING_CYCLIC_MIXED` (2, 8, 24, 25, 29):
   Schattenboxen oder Sprawl könnten so als Ersatz für das Ruderergometer erscheinen. Aus dem Code gelesen, nicht ausgeführt.

## Warum sechs Übungen nicht

Nage-komi, die drei Fallübungen, die Granby-Rolle und das Nackenstrecken mit Kopfgeschirr belasten Kopf oder Hals. In einer Auswertung von 72 schweren Judounfällen in Japan (2003 bis 2010) betrafen 27 von 30 Kopfverletzungen
Personen unter 20 Jahren, 15 der 30 Verletzten starben (Zusammenfassung gelesen, 10.1177/0363546513490662). Die für die Fallschule zitierte Übersicht (10.3390/ijerph19074259) wertet Bewegungsmessungen
bei Erwachsenen aus und beschreibt keine Ausführung. Sie nennt schwere Hirnverletzungen bei jungen und unerfahrenen Judoka häufiger. Frühestens nach Prüfung durch einen Judo- oder Ringertrainer und mit Lösung für Punkt 1 und 2.

## Bessere Quellen, die ich gefunden habe

| Übung | Quelle | Trägt |
|---|---|---|
| Nacken haltend (15 bis 17) | 10.1186/s13102-022-00500-7 (CC BY), 10.7759/cureus.119279 (CC BY) | Hand an Stirn, Hinterkopf, Kopfseite, Druck ohne Bewegung. Untersucht an Erwachsenen mit Nackenbeschwerden, nicht an Sporttreibenden |
| Lat-Dehnung (52) | 10.3390/healthcare14132008 (CC BY) | vor einer Bank knien, Ellenbogen aufgelegt, Rumpf senken |
| Seitschritte (44) | 10.3390/jfmk11030266 (CC BY) | Bandschlaufe, aufrecht oder halb gebeugt; Lage des Bandes noch nachlesen |
| Fallschule (12, 13) | 10.1589/jpts.35.146 (CC BY-NC-ND, nur Verweis) | Ablauf aus Rückenlage, Hocke, Stand; gesunde ältere Erwachsene |

## Urteile je Vorschlag

«Ausführung» heisst: Steht die beschriebene Bewegung so in einer der genannten Quellen (bei 15 bis 17 und 52 in der Ersatzquelle)?

| Nr. | Übung | Ausführung | Urteil | Änderung oder Bemerkung |
|---|---|---|---|---|
| 1 | Uchi-komi mit Partner | teilweise | nach Änderung | Quelle belegt nur, dass es die Übungsform gibt, nicht die Ausführung; Hinweis Körperkontakt und Sturz: nicht in der Schwangerschaft, nicht vor Freigabe nach Kopf- oder Halsverletzung |
| 2 | Uchi-komi mit Band | ja | nach Änderung | Text neu schreiben: der Satz, dass die Bandenden Ärmel und Revers vertreten, steht fast gleich in der Quelle; Augenverletzung durch reissendes Band nennen |
| 3 | Nage-komi (Wurfwiederholungen) | teilweise | nicht übernehmen | Sturz am Partner; Ausführung nicht belegt; Kopfverletzungsrisiko bei Jugendlichen; Aufsicht und Alter kann die App nicht durchsetzen |
| 4 | Judogi- oder Handtuch-Klimmzug | ja | als Entwurf | Quelle beschreibt zwei Handtücher, der Vorschlag ein Tuch mit zwei Enden |
| 5 | Hang am Judogi oder Handtuch | ja | als Entwurf | – |
| 6 | Hang an der Stange | nicht einsehbar | nach Änderung | einsehbare Quelle für die Ausführung nachtragen |
| 7 | Seilklettern | ja | nach Änderung | Sturz aus der Höhe: nicht in der Schwangerschaft; Höhe begrenzen; Aufsicht unter 18 Jahren kann die App nicht durchsetzen |
| 8 | Sprawl | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen; Bauchaufprall: nicht in der Schwangerschaft |
| 9 | Hüftflucht | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen; Rückenlage in der späten Schwangerschaft vermeiden |
| 10 | Brücke mit Drehung über die Schulter | teilweise | nach Änderung | Hüfthub und Drehung belegt; Abbruch bei Nackenschmerz, Schwindel oder Kribbeln ergänzen wie bei den Nackenübungen; Rückenlage |
| 11 | Technisches Aufstehen | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen; Hinweis für Handgelenk und Schulter fehlt |
| 12 | Fallschule rückwärts | nein | nicht übernehmen | die zitierte Arbeit beschreibt keine Ausführung und nur Erwachsene; Ersatzquelle siehe unten; erst nach Prüfung durch einen Judotrainer |
| 13 | Fallschule seitwärts | nein | nicht übernehmen | wie 12 |
| 14 | Fallschule vorwärts (Schulterrolle) | nein | nicht übernehmen | wie 12; auch die Ersatzquelle beschreibt die Schulterrolle in der gelesenen Stelle nicht |
| 15 | Nackenbeugen gegen Widerstand (haltend) | ja | nach Änderung | Quelle ersetzen (siehe unten); ergänzen: nach Kopf- oder Halsverletzung und bei ausstrahlenden Beschwerden erst nach ärztlicher Klärung |
| 16 | Nackenstrecken gegen Widerstand (haltend) | ja | nach Änderung | wie 15 |
| 17 | Seitneigen des Nackens gegen Widerstand (haltend) | ja | nach Änderung | wie 15 |
| 18 | Doppelkinn-Übung (Chin Tuck) | ja | nach Änderung | Abbruchsatz fehlt, obwohl 15 bis 17 ihn haben; sonst wie 15 (Quellen genügen) |
| 19 | Nackenstrecken mit Kopfgeschirr | nicht einsehbar | nicht übernehmen | Zusatzlast auf der Halswirbelsäule ohne einsehbare Quelle für Ausführung und Steigerung; erst nach Fachprüfung, dann nur mit Trainer |
| 21 | Eindringschritt zum Beinangriff | nein | nach Änderung | die Quelle ist eine Videoseite ohne Beschreibung der Ausführung; Quelle ersetzen |
| 22 | Pummeln (Unterhakkampf) | teilweise | nach Änderung | Unterhaken belegt, Übungsablauf nicht; Hinweis Körperkontakt und Sturz: nicht in der Schwangerschaft, nicht vor Freigabe nach Kopf- oder Halsverletzung |
| 23 | Griffkampf-Drill | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen; Hinweis Körperkontakt und Sturz: nicht in der Schwangerschaft, nicht vor Freigabe nach Kopf- oder Halsverletzung |
| 24 | Schattenboxen | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen |
| 25 | Boxsackarbeit | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen; Hinweis für Hand und Handgelenk fehlt; Alias «Sandsack» kollidiert mit dem Gewichtssack der App (`eq_sandbag`) |
| 26 | Pratzenarbeit | nein | nach Änderung | die Quelle (Bob and weave) erwähnt Pratzen nicht; Quelle ersetzen; Hinweis Körperkontakt und Sturz: nicht in der Schwangerschaft, nicht vor Freigabe nach Kopf- oder Halsverletzung |
| 27 | Seitliches Ausweichen (Slip) | ja | als Entwurf | Kopf zur Seite, Drehung und Gewichtsverlagerung belegt (berichtigt nach erneuter Lesung) |
| 28 | Abtauchen und Rollen | ja | nach Änderung | Fehlerliste umschreiben: zwei von drei Punkten stehen so in der Quelle |
| 29 | Sit-through (Durchschieben aus dem Vierfüßerstand) | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen; Kennung und Alias heissen Sit-out, beschrieben ist der Sit-through; Hinweis Handgelenk |
| 30 | Granby-Rolle | nicht einsehbar | nicht übernehmen | Rolle nahe der Halswirbelsäule, einzige Quelle nicht einsehbar; erst nach Prüfung durch einen Trainer |
| 31 | Scheiben-Pinchgriff halten | ja | als Entwurf | – |
| 32 | Handgelenkroller | ja | als Entwurf | Quelle: Arme gestreckt nach vorn; im Vorschlag fehlt die Armhaltung |
| 33 | Handgelenkbeugen | ja | als Entwurf | – |
| 34 | Handgelenkstrecken | ja | als Entwurf | – |
| 35 | Unterarmdrehung mit Hebel | nein | nach Änderung | einsehbare Quellen zeigen Kabelzug oder Drehen ohne Last, nicht die einseitig beladene Hantel; Quelle ersetzen |
| 36 | Scheibenwischer (Beine seitlich führen) | nein | nach Änderung | die Quelle beschreibt die Übung hängend an der Stange, der Vorschlag liegend; Quelle ersetzen; Abbruch bei Rückenschmerz; Rückenlage |
| 37 | Klappmesser (V-Up) | teilweise | nach Änderung | Rückenschmerz, Schwangerschaft und Zeit nach der Geburt nennen; Stufe LOW passt nicht zur gestreckten Form |
| 38 | Band auseinanderziehen | ja | nach Änderung | nah an der wger-Fassung: Bewegungsziel und Rückweg neu formulieren |
| 39 | Schulter-Außenrotation mit Band | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen; nach Schulterverletzung erst nach Klärung |
| 40 | Schulterblatt-Liegestütz | ja | nach Änderung | nah an der wger-Fassung: neu formulieren |
| 41 | Y-T-W in Bauchlage | nein | nach Änderung | die Quelle nennt nur den Zweck, keine Armstellungen; Quelle ersetzen |
| 42 | Wandgleiten der Arme | nein | nach Änderung | beide einsehbaren Quellen zeigen anderes: Rücken zur Wand, bzw. eine Knieübung gleichen Namens; Quelle ersetzen |
| 43 | Muschel (Clamshell) | ja | als Entwurf | – |
| 44 | Seitschritte mit Miniband | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen (siehe unten) |
| 45 | Einbeinstand | ja | als Entwurf | eine Quelle stammt aus der Nachbehandlung am Knie; keine Reha-Aussage daraus ableiten |
| 46 | Hüft-Flugzeug | ja | nach Änderung | Text neu schreiben: folgt der wger-Fassung Satz für Satz |
| 47 | Kosaken-Kniebeuge | nein | nach Änderung | die Quelle nennt nur Zweck und Muskeln; Quelle ersetzen |
| 48 | Adduktoren-Rückschieben | ja | nach Änderung | nah an der wger-Fassung: neu formulieren |
| 49 | Schmetterlingsdehnung | teilweise | als Entwurf | Vorneigen ist eigene Ergänzung |
| 50 | Dehnung der Oberschenkelrückseite | teilweise | nach Änderung | einsehbare Quelle zeigt nur die Form auf dem Stuhl; bei Kribbeln oder Ausstrahlung ins Bein aufhören |
| 51 | Nadel einfädeln | ja | als Entwurf | Öffnen des Arms zur Decke ist eigene Ergänzung |
| 52 | Lat- und Schulterdehnung kniend | ja | als Entwurf | Quelle ersetzen (siehe unten) |
| 53 | Raupengang (Inchworm) | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen; Hinweis Handgelenk |
| 54 | Handgelenk-Mobilisation | teilweise | als Entwurf | Kreisen belegt, Wiegen im Vierfüsserstand ist eigene Ergänzung |
| 55 | Nacken-Mobilisation | nicht einsehbar | nach Änderung | einsehbare Quelle nachtragen; nach Kopf- oder Halsverletzung erst nach Klärung |
| 56 | Landmine-Drücken einarmig | ja | als Entwurf | – |
| 57 | Fußheben (Schienbeinmuskel) | teilweise | als Entwurf | Quelle: frei stehend; die Wand ist eigene Ergänzung |
| 58 | Reverse Nordic | nein | nach Änderung | die Quelle nennt nur den Namen; Quelle ersetzen; nach Knieverletzung erst nach Klärung |

## Grenzen

- **Nicht einsehbar:** free-exercise-db und Open Exercise (Zugriff auf fremde Repositorys gesperrt), Grapplearts und die Griffkampf-Übersicht (Abruf verweigert). Das wurde nicht umgangen.
  Open Exercise ist laut Verzeichnis aus wger abgeleitet und damit keine zweite unabhängige Quelle.
- Von den beiden Judo-Arbeiten zu 1 bis 3 und zu Kopfverletzungen lag nur die Zusammenfassung vor.
- Ob ein Text zu nah an der Quelle ist, ist eine Einschätzung, keine Rechtsauskunft. Mit den gesperrten Quellen liess sich nichts vergleichen.
- Hinweise zu Verletzung, Schwangerschaft und Kindern sind Vorschläge für die Fachprüfung.
