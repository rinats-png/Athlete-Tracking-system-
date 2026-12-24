/** Klammerzusatz am Ende eines Testnamens: «Griffkraft (Handdynamometer)» → Name und Unterzeile. */
export function splitTitle(name: string): [string, string] {
  const m = /^(.+?)\s+(\([^()]+\))$/.exec(name)
  return m ? [m[1], m[2]] : [name, '']
}
