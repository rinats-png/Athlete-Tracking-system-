import { useSyncExternalStore } from 'react'

function useQuery(media: string) {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(media)
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia(media).matches,
  )
}

/** Ab 1024 px gibt es Seitenspalten. Was dort anders steht, steht so nur einmal im Baum. */
export const useWide = () => useQuery('(min-width: 1024px)')

/** Niedriger Schirm (etwa 320×568): was zuerst sichtbar sein muss, steht dann auch im Baum zuerst. */
export const useLow = () => useQuery('(max-height: 600px)')
