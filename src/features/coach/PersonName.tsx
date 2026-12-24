import { Fragment } from 'react'
import { cn } from '@/lib/utils'
import { splitCode } from './nameCode'

/**
 * Anzeigename, bei dem die unterscheidende Kennung nie abgeschnitten oder
 * zerteilt wird. `clip`: höchstens zwei Zeilen, umbrochen nur zwischen den
 * Wörtern (Vorname / Rest), ein zu langes Wort endet mit «…»; die Kennung
 * steht dann in eigener Zeile.
 */
export function PersonName({ name, clip }: { name: string; clip?: boolean }) {
  const [base, code] = splitCode(name)
  if (!code) return clip ? <Gekuerzt name={name} /> : <>{name}</>
  return (
    <>
      <span className={cn(clip && 'block truncate')}>{base}</span>{' '}
      <span className={cn('whitespace-nowrap', clip && 'block')}>{code}</span>
    </>
  )
}

/** Bricht nie mitten im Wort: bei grosser Schrift steht der Nachname unter dem Vornamen. */
function Gekuerzt({ name }: { name: string }) {
  const at = name.indexOf(' ')
  if (at < 0) return <span className="block truncate">{name}</span>
  return (
    <span className="flex flex-wrap gap-x-[0.28em]" title={name}>
      <span className="block max-w-full truncate">{name.slice(0, at)}</span>{' '}
      <span className="block max-w-full truncate">{name.slice(at + 1)}</span>
    </span>
  )
}

/** Mehrere Namen in einer Zeile, mit Komma getrennt. */
export function PersonNames({ names }: { names: string[] }) {
  return (
    <>
      {names.map((name, i) => (
        <Fragment key={i}>
          {i > 0 && ', '}
          <PersonName name={name} />
        </Fragment>
      ))}
    </>
  )
}
