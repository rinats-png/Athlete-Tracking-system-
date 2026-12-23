import type { StoredAthlete } from '@/lib/store/localStore'

/**
 * Namen und Kreis der betreuten Personen — an EINER Stelle.
 *
 * Zwei «Max Muster» müssen in Liste, Kiosk, Teamtest, Testtag und Bericht
 * gleich heissen und trotzdem auseinanderzuhalten sein. Die Kennung dafür
 * kommt aus der stabilen Personen-ID; die rohe ID erscheint nie als Name.
 */

/**
 * Das Eigenprofil des Geräts (`isSelf`): der erste Athlet eines Bestands.
 * Wer diesem Profil selbst einen Namen gibt, führt es als Athleten.
 */
export function isOwnProfile(a: Pick<StoredAthlete, 'isSelf' | 'name'>): boolean {
  return a.isSelf && !a.name.trim()
}

/** Die betreuten Personen: ohne Archivierte und ohne das Eigenprofil. Grundlage aller Teamzahlen. */
export function teamRoster<T extends Pick<StoredAthlete, 'isSelf' | 'name' | 'archived'>>(athletes: T[]): T[] {
  return athletes.filter((a) => !a.archived && !isOwnProfile(a))
}

type Named = Pick<StoredAthlete, 'id' | 'name' | 'profile'>

/** Doppelte Leerzeichen und zerlegte Umlaute sehen gleich aus und gelten darum als derselbe Name. */
const baseName = (a: Named) =>
  (a.name.trim() || [a.profile?.firstName, a.profile?.lastName].filter(Boolean).join(' '))
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()

const codeOf = (id: string, length: number) => id.replace(/[^a-z0-9]/gi, '').slice(-length).toUpperCase()

/**
 * Anzeigename je ID. Kommt ein Name (oder «ohne Namen») mehrfach vor, hängt
 * eine kurze Kennung daran. Gerechnet wird über den GANZEN Bestand, auch
 * Archivierte: so heisst eine Person auf jedem Bildschirm gleich.
 */
export function athleteNames(athletes: Named[], unnamed = ''): Map<string, string> {
  const groups = new Map<string, Named[]>()
  for (const a of athletes) {
    const key = baseName(a).toLocaleLowerCase()
    groups.set(key, [...(groups.get(key) ?? []), a])
  }
  const names = new Map<string, string>()
  for (const group of groups.values()) {
    let length = 4
    while (length < 36 && new Set(group.map((a) => codeOf(a.id, length))).size < group.length) length++
    for (const a of group) {
      const base = baseName(a) || unnamed
      names.set(a.id, group.length > 1 ? `${base} #${codeOf(a.id, length)}`.trim() : base)
    }
  }
  return names
}
