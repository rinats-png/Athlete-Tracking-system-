import type { TrainingSource } from '@/domain/trainingTypes'
import type { MeasureValidation } from './barPathValidation'

/**
 * Freigabe der Sprungdiagnostik per Kamera (R12.12, Funktion M25,
 * docs/r12/sprungdiagnostik.md) — dasselbe Prüf-Gate wie der Hantelweg:
 * Quelle, Evidenzangabe, Grenzen, Prüfstatus.
 *
 * Ungeprüft ist das VERFAHREN in dieser App: Erkennung von Absprung und
 * Landung aus den Fußpunkten eines Smartphone-Videos. Geprüft ist es nur am
 * künstlichen Springer (tests/jump.spec.ts), nicht gegen Kontaktmatte oder
 * Kraftmessplatte. Bis dahin ist der Bereich nur im Vorschaubau sichtbar
 * (`VITE_TRAINING_PLAN=preview`), jeder Wert mit Band und «nicht validiert»,
 * und nichts wird als Testergebnis gespeichert.
 *
 * Die Quellen belegen die Formeln (Höhe aus der Flugzeit, RSI) und dass
 * Hochgeschwindigkeitsvideo grundsätzlich gegen Messgeräte bestehen KANN —
 * nicht, dass dieses Verfahren es tut.
 *
 * Geprüft wird mit Namen und Datum (`review`), nicht durch Ändern des Codes.
 */
export const JUMP_SOURCES: Record<string, TrainingSource> = {
  bosco_1983: {
    id: 'bosco_1983',
    citation: 'Bosco C, Luhtanen P, Komi PV (1983). A simple method for measurement of mechanical power in jumping. European Journal of Applied Physiology 50(2): 273–282.',
    url: 'https://doi.org/10.1007/BF00422166',
    fullTextChecked: false,
  },
  flanagan_comyns_2008: {
    id: 'flanagan_comyns_2008',
    citation: 'Flanagan EP, Comyns TM (2008). The use of contact time and the reactive strength index to optimize fast stretch-shortening cycle training. Strength and Conditioning Journal 30(5): 32–38.',
    url: 'https://doi.org/10.1519/SSC.0b013e318187e25b',
    fullTextChecked: false,
  },
  markwick_2015: {
    id: 'markwick_2015',
    citation: 'Markwick WJ, Bird SP, Tufano JJ, Seitz LB, Haff GG (2015). The intraday reliability of the reactive strength index calculated from a drop jump in professional men’s basketball. International Journal of Sports Physiology and Performance 10(4): 482–488.',
    url: 'https://doi.org/10.1123/ijspp.2014-0265',
    fullTextChecked: false,
  },
  linthorne_2001: {
    id: 'linthorne_2001',
    citation: 'Linthorne NP (2001). Analysis of standing vertical jumps using a force platform. American Journal of Physics 69(11): 1198–1204.',
    url: 'https://doi.org/10.1119/1.1397460',
    fullTextChecked: false,
  },
  balsalobre_2015: {
    id: 'balsalobre_2015',
    citation: 'Balsalobre-Fernández C, Glaister M, Lockey RA (2015). The validity and reliability of an iPhone app for measuring vertical jump performance. Journal of Sports Sciences 33(15): 1574–1579.',
    url: 'https://doi.org/10.1080/02640414.2014.996184',
    fullTextChecked: false,
  },
  gallardo_fuentes_2016: {
    id: 'gallardo_fuentes_2016',
    citation: 'Gallardo-Fuentes F, Gallardo-Fuentes J, Ramírez-Campillo R, et al. (2016). Intersession and intrasession reliability and validity of the My Jump app for measuring different jump actions in trained male and female athletes. Journal of Strength and Conditioning Research 30(7): 2049–2056.',
    url: 'https://doi.org/10.1519/JSC.0000000000001304',
    fullTextChecked: false,
  },
  haynes_2019: {
    id: 'haynes_2019',
    citation: 'Haynes T, Bishop C, Antrobus M, Brazier J (2019). The validity and reliability of the My Jump 2 app for measuring the reactive strength index and drop jump performance. Journal of Sports Medicine and Physical Fitness 59(2): 253–258.',
    url: 'https://doi.org/10.23736/S0022-4707.18.08195-1',
    fullTextChecked: false,
  },
  winter_2009: {
    id: 'winter_2009',
    citation: 'Winter DA (2009). Biomechanics and Motor Control of Human Movement. 4. Auflage. Hoboken: Wiley.',
    url: 'https://doi.org/10.1002/9780470549148',
    fullTextChecked: false,
  },
}

export const JUMP_VALIDATION: MeasureValidation = {
  id: 'jump_video_flight_time',
  version: '0.1.0',
  title: 'Flugzeit, Sprunghöhe, Kontaktzeit und RSI aus dem Video (Fußpunkte)',
  // Entwicklungsstufe (docs/r12/agenten-briefing.md): 3 = synthetisch geprüft (künstlicher Springer, Monte-Carlo).
  stage: 3,
  evidence: {
    // Belegt sind die Formeln und Videoverfahren mit Handmarkierung (My Jump),
    // nicht die automatische Erkennung aus geschätzten Körperpunkten.
    strength: 'INSUFFICIENT',
    sourceIds: ['bosco_1983', 'flanagan_comyns_2008', 'markwick_2015', 'linthorne_2001', 'balsalobre_2015', 'gallardo_fuentes_2016', 'haynes_2019', 'winter_2009'],
    limitations: [
      'Nur am künstlichen Springer geprüft, nicht gegen Kontaktmatte oder Kraftmessplatte.',
      'Die Fußpunkte sind Schätzungen eines Posenmodells; Schuhe, Kleidung, Licht und Bildwinkel verschieben sie.',
      'Die Flugzeitmethode setzt gleiche Körperhaltung bei Absprung und Landung voraus.',
      'Zeitlupen müssen echte Bildzeitstempel und den richtigen Zeitlupenfaktor haben.',
      'Werte aus Video, Matte und Kraftmessplatte sind nicht untereinander vergleichbar.',
    ],
  },
  review: { state: 'unreviewed' },
}
