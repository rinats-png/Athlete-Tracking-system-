import { WORKOUT_BOARD_LIMITS } from '@/domain/workoutBoard'

export const WORKOUT_BOARD_FILE_LIMIT = 4 * 1024 * 1024
const MAX_IMAGE_PIXELS = 16_000_000
const MAX_PDF_STREAM = 128 * 1024
const MAX_TEXT_BYTES = WORKOUT_BOARD_LIMITS.characters * 4

export type BoardFileIssue = 'fileType' | 'fileLarge' | 'imageInvalid' | 'pdfManual' | 'fileUnreadable'
type OpenBoardFile =
  | { kind: 'text' | 'pdf'; text: string }
  | { kind: 'image'; width: number; height: number }
  | { kind: 'issue'; issue: BoardFileIssue }

const sameBytes = (a: Uint8Array, b: readonly number[]) => b.every((value, i) => a[i] === value)
const validDimensions = (width: number, height: number) => width > 0 && height > 0 && width <= 8192 && height <= 8192 && width * height <= MAX_IMAGE_PIXELS

/** Dimensionen aus dem Dateikopf vor der Dekodierung lesen. */
function imageDimensions(bytes: Uint8Array, png: boolean): [number, number] | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (png) {
    if (bytes.length < 24 || !sameBytes(bytes, [137, 80, 78, 71, 13, 10, 26, 10]) ||
      view.getUint32(8) !== 13 || view.getUint32(12) !== 0x49484452) return null
    return [view.getUint32(16), view.getUint32(20)]
  }
  if (!sameBytes(bytes, [0xff, 0xd8])) return null
  let offset = 2
  while (offset + 8 < bytes.length && bytes[offset] === 0xff) {
    while (bytes[offset] === 0xff) offset++
    const marker = bytes[offset++]
    if (offset + 2 > bytes.length || marker === 0xda || marker === 0xd9) return null
    const length = view.getUint16(offset)
    if (length < 2 || offset + length > bytes.length) return null
    if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) return [view.getUint16(offset + 5), view.getUint16(offset + 3)]
    offset += length
  }
  return null
}

async function unpackPdfStream(source: Uint8Array, compressed: boolean): Promise<Uint8Array | null> {
  if (source.length > MAX_PDF_STREAM) return null
  if (!compressed) return source
  if (typeof DecompressionStream !== 'function') return null

  const stream = new Blob([new Uint8Array(source)]).stream().pipeThrough(new DecompressionStream('deflate'))
  const reader = stream.getReader()
  const buffer = new Uint8Array(MAX_PDF_STREAM)
  let length = 0
  let canceled = false
  const stop = setTimeout(() => { canceled = true; void reader.cancel().catch(() => undefined) }, 2000)
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return canceled ? null : buffer.subarray(0, length)
      if (length + value.length > buffer.length) return null
      buffer.set(value, length)
      length += value.length
    }
  } catch {
    return null
  } finally {
    clearTimeout(stop)
    await reader.cancel().catch(() => undefined)
  }
}

/**
 * Enger, schreibfreier PDF-Textpfad: eine Seite, ein direkt adressierter
 * Inhaltsstrom, optional Flate, einfache PDF-Textoperatoren. Bilder,
 * Schriftmappings, Anhänge, Formulare und PDF-Aktionen werden nicht gelesen
 * oder ausgeführt. Andere Dateien bleiben über manuelle Übertragung nutzbar.
 */
export async function readSimpleWorkoutPdf(bytes: Uint8Array): Promise<string | null> {
  if (bytes.length > WORKOUT_BOARD_FILE_LIMIT) return null
  const decoder = new TextDecoder('windows-1252')
  const document = decoder.decode(bytes)
  if (!/^%PDF-[12]\.\d/.test(document) ||
    /\/(?:Encrypt|ObjStm|ToUnicode)\b|\/Subtype\s*\/Type0\b/.test(document) ||
    (document.match(/\/Type\s*\/Page\b/g) ?? []).length !== 1) return null

  const content = /\/Contents\s+(\d{1,8})\s+(\d{1,5})\s+R\b/.exec(document)
  if (!content) return null
  const objectPattern = new RegExp(`(?:^|[\\r\\n])${content[1]}[ \\t]+${content[2]}[ \\t]+obj\\s*<<([^<>]{1,2048})>>[ \\t\\r\\n]*stream(?:\\r\\n|\\n)`)
  const object = objectPattern.exec(document)
  if (!object) return null
  const dictionary = object[1]
  const lengthMatch = /\/Length\s+(\d{1,7})\b(?!\s+\d+\s+R\b)/.exec(dictionary)
  const length = Number(lengthMatch?.[1])
  if (!lengthMatch || length < 1 || length > MAX_PDF_STREAM || /\/DecodeParms\b/.test(dictionary)) return null
  const start = object.index + object[0].length
  if (!/^\r?\n?endstream\b/.test(document.slice(start + length, start + length + 12))) return null
  const compressed = /\/Filter\s*\/FlateDecode\b/.test(dictionary)
  if (!compressed && /\/Filter\b/.test(dictionary)) return null
  const plain = await unpackPdfStream(bytes.subarray(start, start + length), compressed)
  if (!plain) return null

  const contentText = decoder.decode(plain)
  // Eingebettete Inline-Bilddaten und verschachtelte Literalstrings gehören
  // nicht zum unterstützten Ausschnitt. Bei Unsicherheit alles manuell prüfen.
  if (/\bBI\b/.test(contentText)) return null
  const textBlocks: string[] = []
  let textStart: number | null = null
  for (const token of contentText.matchAll(/\bBT\b|\bET\b/g)) {
    const offset = token.index ?? 0
    if (token[0] === 'BT') {
      if (textStart != null) return null
      textStart = offset + 2
    } else {
      if (textStart == null || textBlocks.length >= 128) return null
      textBlocks.push(contentText.slice(textStart, offset))
      textStart = null
    }
  }
  if (textStart != null) return null
  const lines: string[] = []
  const literal = /\(((?:\\[^\r\n]|[^()\\\r\n])*)\)/g
  for (const block of textBlocks) {
    const commands = block.matchAll(/\[([^\[\]<>]*)\]\s*TJ\b|\(((?:\\[^\r\n]|[^()\\\r\n])*)\)\s*(Tj\b|'|")|\b(?:Td|TD|Tm)\b|\bT\*/g)
    const expected = [...block.replace(literal, '()').matchAll(/\bTj\b|\bTJ\b|['"]/g)].length
    let recognized = 0
    let line = ''
    for (const item of commands) {
      if (item[1] == null && item[2] == null) {
        if (line.trim()) lines.push(line.trim())
        line = ''
        continue
      }
      recognized++
      const raw = item[1] == null ? [item[2]] : [...item[1].matchAll(literal)].map((value) => value[1])
      if (raw.length === 0 || raw.some((value) => /\\(?![()\\]|[0-7]{3})/.test(value))) return null
      if (item[3] && item[3] !== 'Tj' && line.trim()) {
        lines.push(line.trim())
        line = ''
      }
      line += raw.join('').replace(/\\([()\\]|[0-7]{3})/g, (_, value: string) => value.length === 3 ? decoder.decode(new Uint8Array([parseInt(value, 8)])) : value)
    }
    if (recognized !== expected || expected === 0) return null
    if (line.trim()) lines.push(line.trim())
  }
  const text = lines.join('\n')
  return text && !/[\u0000-\u001f]/u.test(text.replace(/\n/g, '')) && workoutTextFits(text) ? text : null
}

const workoutTextFits = (text: string) => text.length <= WORKOUT_BOARD_LIMITS.characters

export async function openWorkoutBoardFile(file: File): Promise<OpenBoardFile> {
  if (file.size === 0) return { kind: 'issue', issue: 'fileUnreadable' }
  if (file.size > WORKOUT_BOARD_FILE_LIMIT) return { kind: 'issue', issue: 'fileLarge' }
  const name = file.name.toLowerCase()
  const pdf = file.type === 'application/pdf' || (!file.type && name.endsWith('.pdf'))
  const png = file.type === 'image/png' || (!file.type && name.endsWith('.png'))
  const jpeg = file.type === 'image/jpeg' || (!file.type && /\.jpe?g$/.test(name))
  const text = file.type === 'text/plain' || (!file.type && name.endsWith('.txt'))
  if (!(pdf || png || jpeg || text)) return { kind: 'issue', issue: 'fileType' }
  if (text && file.size > MAX_TEXT_BYTES) return { kind: 'issue', issue: 'fileLarge' }
  try {
    if (png || jpeg) {
      const bytes = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer())
      const dimensions = imageDimensions(bytes, png)
      return dimensions && validDimensions(...dimensions)
        ? { kind: 'image', width: dimensions[0], height: dimensions[1] }
        : { kind: 'issue', issue: 'imageInvalid' }
    }
    if (pdf) {
      const extracted = await readSimpleWorkoutPdf(new Uint8Array(await file.arrayBuffer()))
      return extracted ? { kind: 'pdf', text: extracted } : { kind: 'issue', issue: 'pdfManual' }
    }
    const extracted = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    return workoutTextFits(extracted) ? { kind: 'text', text: extracted } : { kind: 'issue', issue: 'fileLarge' }
  } catch {
    return { kind: 'issue', issue: 'fileUnreadable' }
  }
}
