import { readDeletion } from './deletionNote'

/**
 * Beim Start: ein bestätigt gelöschtes Konto, dessen Gerät noch nicht geräumt
 * ist (das Fenster ging dazwischen zu). Geladen wird das Räumen nur dann.
 */
export async function finishDeletion(): Promise<void> {
  const note = readDeletion()
  if (!note?.done) return
  const [{ wipeAccount }, { clearAccount }] = await Promise.all([import('@/lib/store/wipeDevice'), import('@/features/auth/account')])
  await wipeAccount(note.user)
  clearAccount()
}
