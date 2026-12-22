# Statusbericht: feste Zeiten und Inhalt

Zeiten (Europe/Berlin, täglich): 07:00, 13:00, 19:00; einmalig am 22.12. zusätzlich 14:01 und 16:00.
Die geplanten Läufe starten um 06:52/12:52/18:52, damit der Bericht zur vollen Stunde vorliegt.

Ablauf: Fakten selbst erheben (Git, Prüfläufe, Agentenstände, `get_session` für Modell und Kontingentfenster),
nie aus früheren Berichten abschreiben. Speichern unter `docs/sprint/berichte/JJJJ-MM-TT_HHMM.md` (öffentlich:
keine Modellbezeichnungen, keine Personenangaben), committen, pushen, im Chat ausgeben, PushNotification.

Inhalt: Sprintauftrag §20 und die Abschnitte A–I des Auftrags vom 22.12., 13 Uhr (docs/masterauftraege/03-STATUSAUDIT.md):
A Gesamtfortschritt (mit Berechnungsgrundlage und Veränderung) · B Erledigt (implementiert / integriert /
getestet / unabhängig abgenommen) · C Offen (Priorität, Stand, Abhängigkeit, Restaufwand) · D Wissenschaft ·
E Technische Qualität (inkl. aller Synchronisationsfälle) · F Produkt und Design · G Cloud und Sprint ·
H Prognose (optimistisch/realistisch/pessimistisch) · I Betreiberentscheidungen mit Empfehlung.

Nichts als funktionsfähig melden, was nur geplant ist. Unbekanntes als unbekannt führen.

Ab 22.12., 19:00 zusätzlich (Nachsteuerung Ziffer 11): tatsächlich aktive Cloud-Umgebungen (`list_sessions` mit `children`),
produktive Agentenzahl und Last je Umgebung (von den Sitzungen gemeldet, sonst «unbekannt»), behobene und verbleibende
Synchronisationsfehler (Ausgang: 15), Zahl unabhängig abgenommener Pakete, Fortschritt der zweiten Recherchewelle je Gruppe und
Status, zusätzliche Testvarianten, tatsächlich nutzbare Fremdvergleiche, Fortschritt der Designumsetzung (Ansichten x von y),
neue Fertigstellungstermine. Getroffene Entscheidungen nicht erneut vorlegen.
