import { isBoth, readAccount, writeAccount, type Account, type AccountRole } from './account'
import { roleStep } from '@/domain/accountAreas'
import { readServerRole, writeServerRole } from '@/lib/supabase/accountRole'
import { syncEnabled } from '@/lib/supabase/syncPreference'

/** Die Rolle wechseln. Eine Stufe der bisherigen Rolle bleibt nicht stehen. */
const withRole = (account: Account, role: AccountRole, both: boolean): Account => ({
  ...account,
  role,
  tests: both,
  planId: role === account.role ? account.planId : null,
})

async function push(chosen: Account): Promise<void> {
  if (!(await writeServerRole(chosen.role, isBoth(chosen)))) return
  const now = readAccount()
  if (now && now.role === chosen.role && isBoth(now) === isBoth(chosen)) writeAccount({ ...now, roleState: 'saved' })
}

/** Eine ausdrückliche Wahl: sofort auf dem Gerät, dann zum Server — notfalls später. */
export async function chooseRole(role: AccountRole, both: boolean): Promise<void> {
  const account = readAccount()
  if (!account) return
  const next: Account = { ...withRole(account, role, both), roleState: 'pending' }
  writeAccount(next)
  await push(next)
}

/** Beim Start: Offenes nachholen und eine anderswo gewählte Rolle übernehmen. */
export async function syncAccountRole(): Promise<void> {
  if (!syncEnabled()) return
  const server = await readServerRole()
  const account = readAccount()
  if (!server || !account) return
  const step = roleStep({ role: account.role, both: isBoth(account), state: account.roleState }, server)
  if (step.kind === 'push') await push(account)
  else if (step.kind === 'saved') writeAccount({ ...account, roleState: 'saved' })
  else if (step.kind === 'adopt') writeAccount({ ...withRole(account, step.next.role, step.next.both), roleState: 'saved' })
}

/** Nach der Anmeldung: Rolle vom Server; ohne Antwort die vorige Vorgabe «Athlet». */
export async function roleFromServer(): Promise<Pick<Account, 'role' | 'tests' | 'roleState'>> {
  const server = await readServerRole()
  if (!server) return { role: 'athlete' }
  if (server.selfTesting == null) return { role: server.role }
  return { role: server.role, ...(server.selfTesting ? { tests: true } : {}), roleState: 'saved' }
}
