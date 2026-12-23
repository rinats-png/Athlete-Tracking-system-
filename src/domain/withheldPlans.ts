/**
 * Bibliothekspläne, die bis zu einer Fachprüfung zurückgehalten sind, mit dem
 * Grund als Textschlüssel (`prog.withheld.why.*`). Fundstellen und Zahlen:
 * docs/training/VORSCHLAG-PLANWIDERSPRUECHE.md.
 *
 * Die Sperre selbst sitzt in `libraryPlanUsable` (kein neuer Start, auch nicht
 * in der Vorschau) und im Import (`planFile.ts`). Ein schon begonnener Plan
 * bleibt unverändert benutzbar und trägt nur einen Hinweis. Einen Eintrag
 * streicht erst eine Fachprüfung, nicht der Prüfstatus der Regeln.
 *
 * Eigene kleine Datei: der Trainingsbereich braucht sie ohne die Bibliothek.
 */
const WITHHELD = {
  // Letzte schwere Einheit 14 Tage vor dem Wettkampf, danach Umfang und Last stark gesenkt.
  PLN_PL_PEAK_8W: 'peaking',
  // Woche 4 und 8 versprechen Entlastung, enthalten aber fast vollen Umfang bei RPE 7–8.
  PLN_HYROX_PERF_12W: 'hyroxDeload',
} as const

export type WithheldReason = (typeof WITHHELD)[keyof typeof WITHHELD]

/** Grund, warum ein Plan zurückgehalten ist; `null`, wenn er es nicht ist. */
export const withheldReason = (planId: string | null | undefined): WithheldReason | null =>
  planId && Object.hasOwn(WITHHELD, planId) ? WITHHELD[planId as keyof typeof WITHHELD] : null
