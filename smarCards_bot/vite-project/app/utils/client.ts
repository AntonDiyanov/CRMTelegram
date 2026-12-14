export function clientInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  const initials = parts
    .slice(0, 2)
    .map((part) => {
      const chars = Array.from(part)
      return chars[0]?.toUpperCase() ?? ''
    })
    .join('')
  return initials || '?'
}

export type AvatarColor = 'primary' | 'success' | 'info' | 'warning'

export function hashSeed(seed: string): number {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return hash
}

export function clientAvatarClass(seed: string): string {
  return `crm-avatar-${hashSeed(seed) % 4}`
}

export function clientAvatarColor(seed: string): AvatarColor {
  const colors: AvatarColor[] = ['success', 'info', 'warning', 'primary']
  return colors[hashSeed(seed) % colors.length] ?? 'primary'
}
