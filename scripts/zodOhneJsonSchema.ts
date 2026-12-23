/**
 * Vite-Baustein, nur für den Bau: zod ohne JSON-Schema-Ausgabe.
 *
 * `zod/v4/classic/schemas.js` hängt jedem Schema `toJSONSchema` und
 * `~standard.jsonSchema` an und zieht dafür den ganzen Übersetzer ins
 * Startpaket (rund 18 KB). Die App ruft beides nie auf. Geprüft wird
 * unverändert: ersetzt werden nur diese Ausgabewege; `aggregateChecks`
 * (hinter `minLength`, `maxValue` …) bleibt echt. Wer die Ausgabe doch
 * braucht, bekommt einen klaren Fehler und nimmt den Baustein heraus.
 */
const PROZESSOREN = 'import * as processors from "../core/json-schema-processors.js";'
const AUSGABE = 'import { createStandardJSONSchemaMethod, createToJSONSchemaMethod } from "../core/to-json-schema.js";'
const ERSATZ = `import { aggregateChecks } from "../core/json-schema-processors.js";
const ohneJsonSchema = () => { throw new Error("JSON-Schema ist im Bau nicht enthalten (scripts/zodOhneJsonSchema.ts)"); };
const processors = new Proxy({}, { get: (_, name) => name === "aggregateChecks" ? aggregateChecks : ohneJsonSchema });`

export function zodOhneJsonSchema() {
  let ersetzt = false
  return {
    name: 'kydon-zod-ohne-json-schema',
    apply: 'build' as const,
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      if (!id.endsWith('/zod/v4/classic/schemas.js')) return null
      if (!code.includes(PROZESSOREN) || !code.includes(AUSGABE)) throw new Error('zodOhneJsonSchema: zod hat sich geändert, Baustein anpassen')
      ersetzt = true
      return { code: code.replace(PROZESSOREN, ERSATZ).replace(AUSGABE, 'const createStandardJSONSchemaMethod = () => ohneJsonSchema, createToJSONSchemaMethod = () => ohneJsonSchema;'), map: null }
    },
    buildEnd() {
      if (!ersetzt) throw new Error('zodOhneJsonSchema: zod/v4/classic/schemas.js nicht gefunden')
    },
  }
}
