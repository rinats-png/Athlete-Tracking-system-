import type { StoredData } from '@/lib/store/localStore'

/** Eine Zeile je geltender Löschung: Ändert sie sich, ist etwas dazugekommen. */
export const goneKey = (data: StoredData): string =>
  [data.deletions, ...data.athletes.map((a) => a.deletions)].map((marks) => marks.filter((m) => m.gone).map((m) => `${m.area}/${m.id}`).join()).join('|')
