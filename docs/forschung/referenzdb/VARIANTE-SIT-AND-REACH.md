# Messvariante Sit-and-Reach: Nullpunkt

Beschreibung für die spätere Migration. Nicht gebaut, nicht freigegeben.

**Grund:** Je nach Kasten steht an der Fusssohle eine andere Zahl. Wer genau bis zur Sohle reicht, hat auf dem einen Kasten 0 cm, auf dem anderen 23 cm. Die App
(`sit_and_reach_cm`) fragt nicht danach. Zwei Werte sind deshalb nur vergleichbar, wenn der Nullpunkt bekannt und gleich ist.

**Vorschlag:** ein freiwilliges Auswahlfeld «Welche Zahl steht an der Fusssohle?»

| Zahl | Kennung | Anzeige | Vergleichswerte unter `wartend/` |
|---|---|---|---|
| ohne Angabe | keine | unbekannt | keine |
| 1 | `sole_0_cm` | 0 cm | `bw-sit-and-reach-basketball-portugal` |
| 2 | `sole_23_cm` | 23 cm | `bw-sit-and-reach-norwegen` |

**Regeln**

- Nie Pflicht, nie geraten. Alle bestehenden Einträge bleiben «unbekannt» und lassen sich nur von Hand ergänzen.
- Verlauf, Bestwert und Vergleich trennen nach dieser Angabe. «Unbekannt» ist nur mit «unbekannt» gleich und bekommt nie einen Fremdvergleich.
- Nicht umrechnen, auch wenn der Abstand der Nullpunkte bekannt ist: Kasten, Schuhe und Zahl der Versuche unterscheiden sich ebenfalls.
- Andere Kästen (etwa 26 oder 38 cm) bekommen später eine eigene Zahl; bis dahin gehören sie zu «unbekannt».

**Was der Bau braucht**

- Messvarianten stehen bei Tests als Zahl in `values` (`src/data/testVariants.ts`). Sit-and-Reach ist aber ein Beobachtungswert (`src/data/observations.ts`) mit einem einzelnen Wert
  und ohne `values`. Nötig sind also ein zusätzliches freiwilliges Feld im Schema mit Migration und neuer Version sowie Eingabe, Export, Import und Abgleich.
- Texte in 8 Sprachen.
- Ein Fremdvergleich setzt zusätzlich den Entscheid des Betreibers voraus, ob Beobachtungswerte überhaupt mit anderen verglichen werden dürfen.
