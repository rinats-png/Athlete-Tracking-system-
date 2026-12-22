import { Fragment } from 'react'
import { cn } from '@/lib/utils'
import { splitCode } from './nameCode'

/**
 * Anzeigename, bei dem die unterscheidende Kennung nie abgeschnitten oder
 * zerteilt wird. `clip`: der Name darf gekürzt werden, die Kennung steht dann
 * in eigener Zeile.
 */
export function PersonName({ name, clip }: { name: string; clip?: boolean }) {
  const [base, code] = splitCode(name)
  if (!code) return clip ? <span className="block truncate">{name}</span> : <>{name}</>
  return (
    <>
      <span className={cn(clip && 'block truncate')}>{base}</span>{' '}
      <span className={cn('whitespace-nowrap', clip && 'block')}>{code}</span>
    </>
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
