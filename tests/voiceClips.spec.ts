import { expect, test } from '@playwright/test'
import { existsSync, statSync } from 'node:fs'
import { allClips, cueClips, VOICE_LANGS, voiceLang } from '../src/lib/voiceClips'

/**
 * Fest eingebaute Ansagen (docs/stimmen.md). Gesichert wird, dass jede
 * Ansage, die der Baukasten verspricht, als Datei in jeder Sprache und für
 * beide Stimmen da ist, und dass Unbekanntes nicht stumm bleibt, sondern an
 * die Systemstimme geht (cueClips → null).
 */

test.describe('Ansagen: Baukasten', () => {
  test('Sätze, Zahlen und Wort + Zahl werden zu Dateien', () => {
    expect(cueClips({ phrase: 'go' })).toEqual(['go'])
    expect(cueClips({ number: 12 })).toEqual(['n12'])
    expect(cueClips({ round: 3 })).toEqual(['wRound', 'n3'])
    expect(cueClips({ interval: 6 })).toEqual(['wInterval', 'n6'])
    expect(cueClips({ km: 21 })).toEqual(['wKm', 'n21'])
    expect(cueClips({ lastSeconds: 10 })).toEqual(['last10'])
  })

  test('was der Baukasten nicht kann, geht an die Systemstimme', () => {
    expect(cueClips({ number: 51 })).toBeNull()
    expect(cueClips({ number: 0 })).toBeNull()
    expect(cueClips({ round: 2.5 })).toBeNull()
    expect(cueClips({ lastSeconds: 7 })).toBeNull()
  })

  test('Sprache aus der Oberfläche; Norwegisch auch als «no»', () => {
    expect(voiceLang('de')).toBe('de')
    expect(voiceLang('en-GB')).toBe('en')
    expect(voiceLang('no')).toBe('nb')
    expect(voiceLang('pt')).toBeNull()
  })

  test('jede Datei liegt in allen 8 Sprachen für beide Stimmen vor', () => {
    const missing: string[] = []
    for (const lang of VOICE_LANGS) {
      for (const kind of ['f', 'm']) {
        for (const id of allClips()) {
          const path = new URL(`../public/voice/${lang}/${kind}/${id}.mp3`, import.meta.url)
          if (!existsSync(path) || statSync(path).size < 800) missing.push(`${lang}/${kind}/${id}`)
        }
      }
    }
    expect(missing).toEqual([])
  })
})
