import ts from 'typescript'

/** Ein Schreibaufruf an den Dienst, wie er im Quelltext steht. */
export interface Aufruf {
  /** Tabelle, Funktion oder Weg; leer, wenn der Name nicht wörtlich dasteht. */
  name: string
  /** Innerhalb von `….send(…)` (`lib/supabase/outgoing.ts`). */
  imTor: boolean
  text: string
}

const SCHREIBT = new Set(['insert', 'upsert', 'update', 'delete'])
/** `from` gibt es auch an Listen. */
const LISTEN = /^(Array|Buffer|\w*Array)$/

/**
 * Jeder Schreibaufruf in einem Quelltext, über den Syntaxbaum gesucht.
 *
 * Ein Textmuster kennt nur die Schreibweise, an die jemand gedacht hat: mit
 * `?.`, `!`, einer Typangabe, doppelten Anführungszeichen oder einer Tabelle in
 * einer Konstanten ging ein Aufruf daran vorbei. Lieber einer zu viel: steht er
 * zu Recht da, bekommt er in `ausgehend.spec.ts` einen Grund.
 */
export function schreibaufrufe(text: string, datei = 'quelle.ts'): Aufruf[] {
  const quelle = ts.createSourceFile(datei, text, ts.ScriptTarget.Latest, true)
  const gefunden: Aufruf[] = []
  const wort = (n: ts.Node | undefined) => (n && ts.isStringLiteralLike(n) ? n.text : '')
  /** Klammern, `!`, `await` und Typzusätze ändern nicht, worauf etwas aufgerufen wird. */
  const kern = (n: ts.Expression): ts.Expression =>
    ts.isParenthesizedExpression(n) || ts.isNonNullExpression(n) || ts.isAwaitExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n) ? kern(n.expression) : n
  const glied = (n: ts.Expression): { an: ts.Expression; was: string } | null => {
    if (ts.isPropertyAccessExpression(n)) return { an: kern(n.expression), was: n.name.text }
    if (ts.isElementAccessExpression(n)) return { an: kern(n.expression), was: wort(n.argumentExpression) }
    return null
  }
  /** Das `from(…)` in einer Kette von Aufrufen, an der etwas hängt. */
  const tabelle = (n: ts.Expression): ts.CallExpression | null => {
    if (!ts.isCallExpression(n)) return null
    const g = glied(n.expression)
    if (!g) return null
    return g.was === 'from' && !LISTEN.test(g.an.getText(quelle)) ? n : tabelle(g.an)
  }
  const besuche = (n: ts.Node, imTor: boolean): void => {
    let tor = imTor
    const merke = (name: string) => gefunden.push({ name, imTor, text: n.getText(quelle).replace(/\s+/g, ' ').slice(0, 90) })
    if (ts.isCallExpression(n)) {
      const g = glied(n.expression)
      const [erstes, zweites] = n.arguments
      if (g?.was === 'send') tor = true
      if (g && SCHREIBT.has(g.was)) {
        const t = tabelle(g.an)
        if (t) merke(wort(t.arguments[0]))
      } else if (g?.was === 'from' && !LISTEN.test(g.an.getText(quelle))) {
        // Eine Tabelle, die in eine Variable geht: was damit geschieht, ist hier nicht zu sehen.
        let oben: ts.Node = n.parent
        while (ts.isNonNullExpression(oben) || ts.isParenthesizedExpression(oben)) oben = oben.parent
        if (!ts.isPropertyAccessExpression(oben) && !ts.isElementAccessExpression(oben)) merke(wort(erstes))
      } else if (g && ['rpc', 'invoke', 'updateUser', 'sendBeacon'].includes(g.was)) merke(wort(erstes))
      else if ((g?.was ?? n.expression.getText(quelle)) === 'fetch' && /\bmethod\b/.test(zweites?.getText(quelle) ?? '')) merke('')
    }
    ts.forEachChild(n, (c) => besuche(c, tor))
  }
  besuche(quelle, false)
  return gefunden
}
