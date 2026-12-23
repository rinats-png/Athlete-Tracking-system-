/** Ohne Meldung vom Browser: so lange bis zum nächsten Versuch. */
const PAUSE_MS = 60_000

/** Der nächste Augenblick, in dem ein Versuch lohnt: Netz zurück, App wieder vorn, oder eine Minute später. */
export function naechsterAnlass(): Promise<void> {
  return new Promise((los) => {
    const jetzt = () => {
      if (document.visibilityState !== 'visible') return
      clearTimeout(uhr)
      window.removeEventListener('online', jetzt)
      document.removeEventListener('visibilitychange', jetzt)
      los()
    }
    const uhr = setTimeout(jetzt, PAUSE_MS)
    window.addEventListener('online', jetzt)
    document.addEventListener('visibilitychange', jetzt)
  })
}

/**
 * Für Arbeit, die niemand ein zweites Mal anstösst (Widerrufenes aus den Kopien
 * nehmen, eine Zweitschrift weglegen): scheitert das Nachladen, wartet sie auf den
 * nächsten Anlass, statt still auszufallen. Wo jemand auf eine Antwort wartet,
 * gehört ein gewöhnliches `import()` hin.
 *
 * Bis dahin können Minuten vergehen: Bestand oder Konto können gewechselt haben,
 * alles kann gelöscht sein. Der Aufrufer liest den Stand danach neu oder prüft ihn.
 */
export async function nachladen<T>(laden: () => Promise<T>): Promise<T> {
  for (;;) {
    try {
      return await laden()
    } catch {
      await naechsterAnlass()
    }
  }
}
