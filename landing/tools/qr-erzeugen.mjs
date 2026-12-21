// QR-Codes für Kampagnen erzeugen (SVG und PNG, helle und dunkle Variante).
//
// Aufruf: npm run qr -- [Ziel-URL]
//
// Ohne Angabe wird ein Testziel verwendet (example.invalid, RFC 2606 reserviert).
// Die Ausgabe ist NICHT druckfreigegeben: das Präfix TESTZIEL steht in jedem Dateinamen,
// bis die endgültige öffentliche Domain verifiziert ist.
import QRCode from 'qrcode'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const ausgabe = join(hier, '..', 'qr')
const TESTZIEL = 'https://example.invalid/go/?utm_source=shirt&utm_medium=qr&utm_campaign=frankfurt_2027&utm_content=athlete_001'
const ziel = process.argv[2] || TESTZIEL

const VARIANTEN = [
  { name: 'hell-auf-dunkel', dunkel: '#FFFFFF', hell: '#0F172A' },
  { name: 'dunkel-auf-hell', dunkel: '#0F172A', hell: '#FFFFFF' },
]
const OPTIONEN = { errorCorrectionLevel: 'Q', margin: 4 }

mkdirSync(ausgabe, { recursive: true })
for (const v of VARIANTEN) {
  const farben = { color: { dark: v.dunkel, light: v.hell } }
  const svg = await QRCode.toString(ziel, { ...OPTIONEN, ...farben, type: 'svg' })
  writeFileSync(join(ausgabe, `TESTZIEL-${v.name}.svg`), svg)
  const png = await QRCode.toBuffer(ziel, { ...OPTIONEN, ...farben, type: 'png', scale: 12 })
  writeFileSync(join(ausgabe, `TESTZIEL-${v.name}.png`), png)
}
writeFileSync(join(ausgabe, 'ziel.txt'), `${ziel}\n`)
console.log(`QR erzeugt in ${ausgabe} für: ${ziel}`)
