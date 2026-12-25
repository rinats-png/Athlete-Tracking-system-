/**
 * Woran eine Person über Bestände hinweg erkannt wird: an ihrer PERSONENKENNUNG (`uid`, am Server `person_uid`).
 *
 * Eine Zufallszahl, vergeben mit dem ersten Eintrag im Konto und dort unveränderlich. Sie steht neben dem Dokument, nicht
 * darin, reist mit der Person in jeden Bestand, in den sie jemand mitnimmt, und wird nie abgeleitet: Kennen beide Seiten
 * eine, entscheidet nur sie. Fehlt sie (Bestände von früher), folgt aus nichts anderem, dass zwei dieselbe Person sind;
 * dann ruht, was davon abhängt, und ein Mensch wird gefragt (`healthSelf.ts`).
 *
 * DIE ANLAGEZEITPUNKTE trennen nur noch: Wer keinen gemeinsam hat, ist jemand anderes. Verbinden dürfen sie bloss auf
 * demselben Gerät, wo ältere Stände nichts Besseres kennen (`sameHere`).
 *
 * Es können mehrere sein. Wer zwei Geräte schon vor der ersten Anmeldung
 * benutzt hat, wurde auf jedem einzeln angelegt; beim Zusammenführen gilt der
 * früheste als `createdAt`, die übrigen bleiben in `origins`. Ginge einer
 * verloren, erkennte ein Bestand, der nur ihn kennt, die Person nicht wieder.
 * Dieselbe Person ist, wer mindestens einen Zeitpunkt gemeinsam hat.
 */
export interface Born {
  createdAt: string
  origins?: string[]
  uid?: string
}

export const birthsOf = (a: Born): string[] => [...new Set([a.createdAt, ...(a.origins ?? [])])]

export const samePerson = (a: Born, births: readonly string[]): boolean => birthsOf(a).some((at) => births.includes(at))

/** Zwei Stände auf diesem Gerät, etwa Bestand und Sicherung: dieselbe Person? Es zählt die Personenkennung, sonst ein gemeinsamer Zeitpunkt. */
export const sameHere = (a: Born, b: Born): boolean => (a.uid && b.uid ? a.uid === b.uid : samePerson(a, birthsOf(b)))

/** Belegt, dass dort jemand anderes steht: eine andere Personenkennung; kennt eine Seite keine, dann, dass kein Anlagezeitpunkt gemeinsam ist. */
export const isSomeoneElse = (here: Born, uid: string | null | undefined, births: readonly string[]): boolean =>
  here.uid && uid ? here.uid !== uid : births.length > 0 && !samePerson(here, births)

/** Mit der Personenkennung vom Server. `null`: Die Zeile trägt keine, dann gilt auch hier keine; `undefined`: Der Server sagt nichts dazu. */
export function withUid<T extends Born>(a: T, uid: string | null | undefined): T {
  if (uid === undefined || (a.uid ?? null) === uid) return a
  if (uid !== null) return { ...a, uid }
  const { uid: _gone, ...rest } = a
  return rest as T
}

/** Alle Zeitpunkte beider Seiten, auf jedem Gerät in derselben Ordnung. */
export function joinBirths(a: Born, births: readonly string[]): Born {
  const [createdAt, ...origins] = [...new Set([...birthsOf(a), ...births])].sort()
  return origins.length > 0 ? { createdAt, origins } : { createdAt }
}

/** Aus einem Dokument, wie es auf dem Server steht. Leer: Es sagt nichts darüber. */
export function birthsIn(document: unknown): string[] {
  const { createdAt, origins } = (document ?? {}) as { createdAt?: unknown; origins?: unknown }
  return [createdAt, ...(Array.isArray(origins) ? origins : [])].filter((at): at is string => typeof at === 'string' && at !== '')
}

/**
 * Ohne Personenkennung und ohne je gemeinsamen Stand: Stehen auf beiden Seiten verschiedene Namen und ist kein Anlagezeitpunkt
 * gemeinsam, sind es zwei Menschen, etwa zwei Geräte einer Familie unter einem Konto. Jeder frische Bestand nennt seine erste
 * Person gleich; ohne diese Regel flössen Messwerte und Gesundheitsangaben beider in eine zusammen, und ein Widerruf der einen
 * träfe die andere. Zwei Einträge für denselben Menschen sind sichtbar und zu beheben, das Vermischte nicht.
 */
export function namedOther(here: Born & { name: string }, document: unknown): boolean {
  const there = (document as { name?: unknown } | null | undefined)?.name
  const plain = (name: string) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
  return typeof there === 'string' && plain(there) !== '' && plain(here.name) !== '' && plain(there) !== plain(here.name) && birthsIn(document).length > 0 && !samePerson(here, birthsIn(document))
}
