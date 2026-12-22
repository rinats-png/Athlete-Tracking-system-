/**
 * Schreibt wiederkehrende Angaben (Quelle, Verfahren, Lizenz, Prüfvermerk …)
 * einmal als Konstante statt in jeden Eintrag. Die Einträge liegen im
 * Startpaket; ausgeschrieben waren es rund 165 KB, davon fast die Hälfte
 * Wiederholung. Inhalt und Reihenfolge bleiben gleich. Jeder Eintrag bekommt
 * sein eigenes Objekt (Funktion statt geteiltem Wert): wer einen Eintrag
 * ändert, etwa eine Prüfung an einer Kopie, trifft keinen zweiten.
 */
const GETEILT = ['historie', 'kategorien', 'verfahren', 'anwendungsbereich', 'gruppe', 'quelle', 'nutzung', 'pruefung']

export function kompakteEintraege(eintraege) {
  const anzahl = new Map()
  const schluessel = (feld, wert) => `${feld}\u0000${JSON.stringify(wert)}`
  for (const e of eintraege) for (const feld of GETEILT) if (feld in e) anzahl.set(schluessel(feld, e[feld]), (anzahl.get(schluessel(feld, e[feld])) ?? 0) + 1)

  const namen = new Map()
  const konstanten = []
  const zeilen = eintraege.map((e) => {
    const felder = Object.entries(e).map(([feld, wert]) => {
      const k = schluessel(feld, wert)
      const text = JSON.stringify(wert)
      if (!GETEILT.includes(feld) || anzahl.get(k) < 2 || text.length < 30) return `${JSON.stringify(feld)}:${text}`
      if (!namen.has(k)) {
        namen.set(k, `W${namen.size}`)
        konstanten.push(`const ${namen.get(k)} = (): ReferenzEintrag['${feld}'] => (${text})`)
      }
      return `${JSON.stringify(feld)}:${namen.get(k)}()`
    })
    return `  {${felder.join(',')}},`
  })
  return { konstanten: konstanten.join('\n'), zeilen: zeilen.join('\n') }
}

/** Lange Texte, die mindestens dreimal vorkommen, stehen einmal als `T0`, `T1` … im Kopf. */
export function textKonstanten(inhalt) {
  const TEXT = /"(?:[^"\\\n]|\\.){40,}"/g
  const anzahl = new Map()
  for (const t of inhalt.match(TEXT) ?? []) anzahl.set(t, (anzahl.get(t) ?? 0) + 1)
  const namen = new Map()
  const ersetzt = inhalt.replace(TEXT, (t) => {
    if (anzahl.get(t) < 3) return t
    if (!namen.has(t)) namen.set(t, `T${namen.size}`)
    return namen.get(t)
  })
  if (namen.size === 0) return inhalt
  const kopf = [...namen].map(([t, n]) => `const ${n} = ${t}`).join('\n')
  const nachImport = /^import type .*$/m
  return ersetzt.replace(nachImport, (zeile) => `${zeile}\n\n${kopf}`)
}
