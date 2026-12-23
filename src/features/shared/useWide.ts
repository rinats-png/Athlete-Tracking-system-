import { useSyncExternalStore } from 'react'

/** Ab 1024 px gibt es Seitenspalten. Was dort anders steht, steht so nur einmal im Baum. */
const WIDE = '(min-width: 1024px)'

export const useWide = () =>
  useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(WIDE)
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia(WIDE).matches,
  )
