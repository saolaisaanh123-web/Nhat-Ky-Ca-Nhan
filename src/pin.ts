const pinPattern = /^\d{6,12}$/
export const lockMinutes = [1, 5, 15, 30] as const
export type PinConfig = { salt: number[]; digest: string; minutes: number }

export async function pinDigest(pin: string, salt: number[]) {
  if (!pinPattern.test(pin)) throw new Error('Nhập mã PIN từ 6 đến 12 chữ số.')
  const secret = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: Uint8Array.from(salt) }, secret, 256)
  return Array.from(new Uint8Array(bits), value => value.toString(16).padStart(2, '0')).join('')
}

export function pinKey(owner: string) { return 'archive-pin:' + owner }

export function loadPin(owner: string): PinConfig | null {
  const raw = localStorage.getItem(pinKey(owner))
  return raw ? JSON.parse(raw) as PinConfig : null
}
