import { expect, test } from '@playwright/test'
import { TEST_CATALOG } from '../src/data/testCatalog'
import { GENERIC, TEST_PROCEDURES } from '../src/data/testProcedure'
import { FORMULA_BY_METRIC } from '../src/domain/formulaRegistry'
import { pruefeUebersetzt, pruefeVerboten, texte } from './streichungen'

/** Messvorschriften und Testtexte ohne unbelegte Stärke- und Ursachenangaben (Vorschläge 35, 87, 88, 94, 99, 104, 105, 109). */
const quelle = texte(TEST_CATALOG, GENERIC, TEST_PROCEDURES)

test('keine der gestrichenen Aussagen steht mehr in einer Sprache', () => {
  pruefeVerboten(quelle, {
    de: ['misst man Ermüdung', 'Militärstandard', 'aeroben Schwelle geprägt', 'für die aerobe Leistungsfähigkeit', 'mehr als alles andere', 'unterscheidet sich erheblich', 'unterscheiden sich erheblich', 'die Zeit erheblich', 'das Ergebnis erheblich', 'das Ergebnis deutlich', 'etablierte Feldschätzung', 'weniger belastend als', 'schon 20 cm'],
    en: ['you measure fatigue', 'common standard in tactical', 'shaped by the aerobic threshold', 'test of aerobic capacity', 'more than anything else', 'differs considerably', 'differ considerably', 'time considerably', 'result considerably', 'result markedly', 'established field estimate', 'less taxing than', 'even 20 cm'],
    es: ['mides fatiga', 'estándar habitual en tests tácticos', 'por el umbral aeróbico', 'para la capacidad aeróbica', 'más que cualquier otra cosa', 'difiere considerablemente', 'difieren considerablemente', 'el tiempo considerablemente', 'el resultado considerablemente', 'de forma marcada', 'estimación de campo establecida', 'menos exigente que', 'incluso 20 cm'],
    fr: ['tu mesures la fatigue', 'standard courant dans les tests tactiques', 'par le seuil aérobie', 'pour la capacité aérobie', 'plus que tout le reste', 'diffère considérablement', 'diffèrent considérablement', 'considérablement le temps', 'considérablement le résultat', 'modifient nettement', 'de terrain établie', 'moins éprouvant que', 'même 20 cm'],
    nl: ['meet je vermoeidheid', 'gangbare standaard in tactische', 'door de aerobe drempel', 'voor het aerobe vermogen', 'meer dan wat ook', 'verschilt aanzienlijk', 'verschillen aanzienlijk', 'de tijd aanzienlijk', 'het resultaat aanzienlijk', 'gevestigde veldschatting', 'minder belastend dan', 'zelfs 20 cm'],
    sv: ['mäter du trötthet', 'standard i taktiska', 'av den aeroba tröskeln', 'för aerob kapacitet', 'mer än något annat', 'skiljer sig avsevärt', 'skiljer sig avsevärt mellan', 'tiden avsevärt', 'resultatet avsevärt', 'resultatet markant', 'etablerade fältskattningen', 'mindre påfrestande än', 'redan 20 cm'],
    da: ['måler du træthed', 'standard i taktisk', 'af den aerobe tærskel', 'af den aerobe kapacitet', 'mere end noget andet', 'adskiller sig betydeligt', 'tiden betydeligt', 'resultatet betydeligt', 'resultatet markant', 'etablerede feltestimat', 'mindre belastende end', 'selv 20 cm'],
    nb: ['måler du tretthet', 'standard i taktisk', 'av den aerobe terskelen', 'for aerob kapasitet', 'mer enn noe annet', 'skiller seg betydelig', 'tiden betydelig', 'resultatet betydelig', 'resultatet markant', 'etablerte feltestimatet', 'mindre krevende enn', 'selv 20 cm'],
  })
})

test('das Formelregister nennt die FTP eine Schätzung', () => {
  const note = FORMULA_BY_METRIC.get('ftp_watt')!.note
  expect(note).toContain('Gebräuchliche Schätzung der FTP, kein Laborwert.')
  expect(note).not.toContain('Schwellenleistung')
})

test('die neuen Texte sind in allen Sprachen übersetzt', () => {
  pruefeUebersetzt(quelle, [
    'Gewertet wird der schnellste.',
    'Zeitlauf über 2414 m (1,5 Meilen).',
    'Zeitlauf über 5 km auf vermessener, flacher Strecke.',
    'Ausdauertest aus dem Mannschaftssport.',
    'sie beeinflusst das Ergebnis.',
    'kann sich unterscheiden.',
    'können sich unterscheiden.',
    'beides kann die Zeit verändern.',
    'sie kann das Ergebnis verändern.',
    'Gelände und Wind können das Ergebnis verändern.',
    'Gebräuchliche Schätzung der FTP',
    'Steigerung in Stufen von einer Minute bis zur Ausbelastung.',
    'Abweichungen im Aufbau verändern die Zeit.',
  ])
})
