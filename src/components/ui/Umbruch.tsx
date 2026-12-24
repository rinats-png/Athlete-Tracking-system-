import { Fragment } from 'react'

/** Name mit erlaubtem Umbruch nach «/», damit «Kurzhantel/Langhantel» nicht mitten im Wort bricht. */
export function Umbruch({ text }: { text: string }) {
  return text.split('/').map((part, i) => <Fragment key={i}>{i > 0 && <>/<wbr /></>}{part}</Fragment>)
}
