import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useAppData } from '@/lib/store/AppDataProvider'
import { ForeignStoreNotice } from './ForeignStore'

/**
 * In diesem Fenster ist noch das frühere Konto offen, angemeldet ist inzwischen
 * ein anderes (`lib/store/foreignStore.ts`): sein Inhalt ist nicht mehr zu sehen,
 * auch keine offenen Dialoge. Verdeckt, nicht verworfen — eine begonnene Eingabe
 * bleibt stehen und ist wieder da, wenn sich das Konto wieder anmeldet.
 *
 * Im Startpaket: muss auch ohne Netz und sofort decken.
 */
export function WindowCover() {
  const covered = useAppData().foreign === 'window'
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!covered) return
    const page = document.documentElement
    page.dataset.covered = ''
    box.current?.focus()
    return () => {
      delete page.dataset.covered
    }
  }, [covered])

  if (!covered) return null
  return createPortal(
    <div ref={box} tabIndex={-1} data-cover data-testid="window-cover" className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center bg-plane px-5 py-10 outline-none">
      <ForeignStoreNotice link={false} />
    </div>,
    document.body,
  )
}
