import type { HealthKeys } from '@/lib/health/crypto'
import { KEY_STORE, openDb } from './backup'

// =============================================================================
// Schluessel der Gesundheitsschicht
// =============================================================================
//
// Der Schluessel entsteht aus einer Phrase, die der Mensch verwahrt
// (src/lib/health/crypto.ts). Damit er nicht bei jedem Start neu eingetippt
// werden muss, liegt er hier — je Konto einer, und beim Abmelden oder
// Geraeteleeren ist er weg.
//
// WAS DAS SCHUETZT UND WAS NICHT: Er ist nicht auslesbar, auch nicht vom
// eigenen Code. Wer das entsperrte Geraet in die Hand bekommt, kann die
// Daten trotzdem sehen — dagegen hilft nur die Geraetesperre. Geschuetzt ist
// der Weg ueber den Server: dort liegt nur Chiffrat.

export async function putHealthKey(userId: string, key: HealthKeys): Promise<boolean> {
  const db = await openDb()
  if (!db) return false
  try {
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(KEY_STORE, 'readwrite')
      tx.oncomplete = () => resolve(true)
      tx.onerror = () => resolve(false)
      tx.onabort = () => resolve(false)
      tx.objectStore(KEY_STORE).put(key, userId)
    })
  } catch {
    return false
  } finally {
    db.close()
  }
}

export async function getHealthKey(userId: string): Promise<HealthKeys | null> {
  const db = await openDb()
  if (!db) return null
  try {
    return await new Promise<HealthKeys | null>((resolve) => {
      try {
        const request = db.transaction(KEY_STORE, 'readonly').objectStore(KEY_STORE).get(userId)
        request.onsuccess = () => resolve((request.result as HealthKeys | undefined) ?? null)
        request.onerror = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
  } finally {
    db.close()
  }
}
