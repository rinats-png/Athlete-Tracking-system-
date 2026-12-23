
/**
 * Die vier Leistungsbereiche des Diagnostik-Einstiegs (Konzept §7):
 * Kraft, Ausdauer, Explosivität, Schnelligkeit. Jeder Bereich fasst
 * Testkategorien zusammen; «Sonstige» im Sportfilter (§9) ist, was in
 * keinen fällt.
 */
export type Area = 'strength' | 'endurance' | 'power' | 'speed'
export const AREAS: Area[] = ['strength', 'endurance', 'power', 'speed']

/** Sportfilter (§9): Bereiche, dazu Technik und Sonstige. */
export type SportFilter = 'all' | Area | 'technique' | 'other'

// Erst mit den Bildschirmen gebraucht, steht darum ausserhalb des Startpakets: `areaGroups.ts`.
export { AREA_CATEGORIES, areaOf, testsForArea, SPORT_FILTERS, matchesSportFilter } from './areaGroups'
