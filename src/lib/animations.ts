/**
 * Animationen aus (K12), zusätzlich zur Systemeinstellung «reduzierte
 * Bewegung»: je Gerät, sofort wirksam (`theme.css`, `data-anim`).
 */
const KEY = 'kydon.anim'

export function animationsEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export function applyAnimations(): void {
  if (animationsEnabled()) delete document.documentElement.dataset.anim
  else document.documentElement.dataset.anim = 'off'
}

export function setAnimationsEnabled(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // privat: gilt für diese Sitzung nicht dauerhaft
  }
  applyAnimations()
}
