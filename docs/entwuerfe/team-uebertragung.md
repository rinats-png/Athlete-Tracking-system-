# Entwurf: Team-Eigentum übertragen

Stand: Datenbankteil entworfen und am lokalen Stapel geprüft (`team-uebertragung.sql`, `-pruefung.sql`). **Keine
Oberfläche, keine Migration im Bau.** Bis dahin schützt `delete-account`: Mit weiteren Mitgliedern wird nicht gelöscht.

Ablauf: Inhaber bietet einem Mitglied an, dieses nimmt an (braucht selbst eine Stufe mit Team). Bestand, Teamrolle
und Rollen wechseln in einer Transaktion; bei gleichen Athletenkennungen bricht alles ab. RLS: Angebot lesen nur
die beiden Beteiligten, schreiben nur über die Funktionen.

Vor dem Bau zu entscheiden oder zu klären:

1. **Eigener Athlet des alten Inhabers** (Rolle «beides») liegt im selben Bestand und würde mitwandern. Er muss
   ausgenommen werden; woran er sicher erkannt wird, ist offen.
2. **Abgleich:** Die Geräte des alten Inhabers erfahren nicht, dass die Zeilen weg sind. Das gehört in den Abgleich.
3. **Verknüpfungen, zugewiesene Pläne, Push** hängen am Konto des Trainers und wandern nicht mit.
4. **Athleten:** Ob sie dem Wechsel des Verantwortlichen zustimmen oder informiert werden müssen (Datenschutz).
5. Gesundheitsdaten und -freigaben wandern nie mit.
6. Das Abo bleibt beim alten Inhaber; er kündigt selbst.
