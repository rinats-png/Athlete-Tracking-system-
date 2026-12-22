import { useSyncExternalStore } from 'react'
import { isBoth, onAccountChange, readAccount } from './account'

/** Hat dieses Konto beide Bereiche («Beides»)? Folgt Änderungen am Konto. */
export function useBoth(): boolean {
  return useSyncExternalStore(onAccountChange, () => isBoth(readAccount()))
}
