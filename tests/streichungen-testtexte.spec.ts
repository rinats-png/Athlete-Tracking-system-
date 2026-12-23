import { test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { GENERIC, TEST_PROCEDURES } from '../src/data/testProcedure'
import { pruefeUebersetzt, pruefeVerboten, texte } from './streichungen'

/** Testtexte ohne unbelegte Deutungen, Vergleiche und die falsche Wendenzahl (Vorschläge 26–29, 32, 33). */
const quelle = texte(TEST_CATALOG, GENERIC, TEST_PROCEDURES)

test('keine der gestrichenen Aussagen steht mehr in einer Sprache', () => {
  pruefeVerboten(quelle, {
    de: ['am häufigsten vorkommt', 'ist die eigentliche Aussage', 'die Frequenz oder die Ausdauer begrenzt', 'aussagekräftigere Wert als die reine Sprungzahl', 'deutlich aussagekräftiger', 'aussagekräftigere Zahl als die Gesamtsumme', 'ist der eigentliche Messwert', 'Schwäche an der Ausdauer liegt', 'trennt die Zugeffizienz', 'aussagekräftigste Teil der Zeit', 'über die letzten Minuten entscheidet', 'entscheidenden Abschnitt', 'ohne Erholung zu kosten', 'doppelt so viele Wenden', 'deutlicher als ein Trainingsblock', 'mehr als ein Trainingsblock', 'als eine Trainingsperiode', 'einzige Station mit direkter', 'bessere Prädiktor'],
    en: ['occurs most often in a bout', 'is the actual finding', 'whether frequency or endurance', 'more informative than the raw jump count', 'markedly more informative', 'more informative number than the total', 'is the actual measurement', 'weakness lies in endurance', 'separates two swimmers', 'most informative part of the time', 'decides the last minutes', 'decisive passage', 'without costing recovery', 'twice the turns', 'more than a training block', 'only station with direct', 'threshold predicts better'],
    es: ['más frecuente en un combate', 'el hallazgo real', 'si el límite es la frecuencia', 'más informativas que el número bruto', 'marcadamente más informativo', 'cifra más informativa que el total', 'es la medición real', 'debilidad está en la resistencia', 'separa con más claridad', 'la parte más informativa', 'decide los últimos minutos de una', 'el pasaje decisivo', 'sin costar recuperación', 'el doble de virajes', 'más que un bloque de entrenamiento', 'única estación con medición', 'el umbral predice mejor'],
    fr: ['le plus fréquent dans un combat', 'le vrai constat', 'si la limite est la fréquence', 'plus informatives que le nombre brut', 'nettement plus informatif', 'plus informatif que le total', 'la vraie mesure', "tient à l'endurance", 'sépare le plus nettement', 'la partie la plus informative', 'décide des dernières minutes', 'le passage décisif', 'sans coûter de récupération', 'deux fois plus de virages', "plus qu'un bloc d'entraînement", 'seule station avec mesure', 'le seuil prédit mieux'],
    nl: ['in een partij het vaakst', 'de eigenlijke bevinding', 'of de frequentie of het uithoudingsvermogen', 'informatiever dan het ruwe aantal', 'duidelijk informatiever', 'informatiever getal dan het totaal', 'de eigenlijke meting', 'zwakte in het uithoudingsvermogen', 'onderscheidt de slagefficiëntie', 'meest informatieve deel', 'de laatste minuten van een', 'de beslissende fase', 'zonder herstel te kosten', 'twee keer zoveel keerpunten', 'meer dan een trainingsblok', 'enige station met directe', 'voorspelt de drempel beter'],
    sv: ['förekommer oftast i en match', 'det egentliga fyndet', 'om frekvens eller uthållighet', 'mer informativa än det råa', 'tydligt mer informativt', 'mer informativ siffra än totalen', 'den egentliga mätningen', 'svaghet ligger i uthålligheten', 'skiljer simtagseffektiviteten', 'mest informativa delen', 'avgör de sista minuterna i', 'det avgörande skedet', 'utan att kosta återhämtning', 'dubbelt så många vändningar', 'än ett träningsblock', 'enda stationen med direkt', 'förutsäger tröskeln bättre'],
    da: ['forekommer oftest i en kamp', 'det egentlige fund', 'om frekvens eller udholdenhed', 'mere sigende end det rå', 'markant mere sigende', 'mere sigende tal end totalen', 'den egentlige måling', 'svaghed ligger i udholdenheden', 'adskiller tageffektiviteten', 'mest sigende del', 'afgør de sidste minutter af', 'den afgørende passage', 'uden at koste restitution', 'dobbelt så mange vendinger', 'end en træningsblok', 'eneste station med direkte', 'forudsiger tærsklen bedre'],
    nb: ['forekommer oftest i en kamp', 'selve funnet', 'om frekvens eller utholdenhet', 'mer informative enn det rå', 'markant mer informativt', 'mer informativt tall enn totalen', 'selve målingen', 'svakhet ligger i utholdenheten', 'skiller takeffektivitet', 'mest informative delen', 'avgjør de siste minuttene i', 'den avgjørende fasen', 'uten å koste restitusjon', 'dobbelt så mange vendinger', 'enn en treningsblokk', 'eneste stasjonen med direkte', 'predikerer terskel bedre'],
  })
})

test('die neuen Texte sind in allen Sprachen übersetzt', () => {
  pruefeUebersetzt(quelle, [
    'Misst die Wiederholbarkeit der Angriffsvorbereitung.',
    'so sieht man den Abfall über die zwei Minuten.',
    'wie sich die Schlagfrequenz über die längere Dauer ändert.',
    'Unterbrechungen zählen und eintragen.',
    'die höchste Spitzenleistung und der Abfall bis zum letzten Sprint.',
    'Woran ein Abstand zur Freistilzeit liegt, sagt der Test nicht.',
    'Die Zugzahl gehört deshalb neben die Zeit.',
    'Eigene Zeitmessung für die Schmetterlingslage.',
    'mit ihr zeigt die App auch den Abfall.',
    'Griffausdauer unter dem eigenen Körpergewicht.',
    'Wiederholtes Angreifen unter Ermüdung.',
    'zeigt die App zusätzlich den Abfall.',
    'Submaximal, gedacht für die Verlaufsbeobachtung.',
    'KYDON-Regel, nicht wissenschaftlich geprüft: Zehn Minuten',
    'eine 25-m-Bahn hat drei Wenden, eine 50-m-Bahn eine.',
    'ein anderes Höhenprofil verändert die Zeit.',
    'ein dickerer Aufschlag verändert das Ergebnis.',
    'Hitze und Wind verändern die Distanz.',
    'dadurch stärker anaerob geprägt.',
    'Die App bildet daraus die mittlere Pace.',
  ])
})
