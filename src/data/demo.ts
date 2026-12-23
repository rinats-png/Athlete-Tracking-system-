/**
 * Zugang zum Beispielsatz (`demoSeed.ts`). Er wird nachgeladen: gebraucht wird
 * er nur im Demo-Modus, im Startpaket trüge ihn jeder Start mit.
 */
let modul: typeof import('./demoSeed') | null = null

export async function ladeDemo() {
  modul ??= await import('./demoSeed')
  return modul
}

/** Der schon geladene Beispielsatz — oder `null`, wenn er nicht ankam. */
export const demo = () => modul
