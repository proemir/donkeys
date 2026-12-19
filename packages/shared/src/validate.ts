import type { ClientMessage } from './protocol.ts'

const MAX_NAME_LENGTH = 64 // World bunu 16'ya kırpar, burada sadece aşırı uzunu elemek için

const isNumber = (v: unknown): v is number => typeof v === 'number'

/**
 * Ağdan gelen güvenilmeyen veriyi ClientMessage'a çevirir, geçersizse null.
 * Sunucu her mesajı World'e vermeden önce buradan geçirmeli.
 */
export function parseClientMessage(raw: unknown): ClientMessage | null {
  if (typeof raw !== 'object' || raw === null) return null
  const m = raw as Record<string, unknown>
  switch (m.type) {
    case 'join':
      return typeof m.name === 'string' && m.name.length <= MAX_NAME_LENGTH
        ? { type: 'join', name: m.name }
        : null
    case 'input':
      return isNumber(m.dx) && typeof m.jump === 'boolean' && isNumber(m.aim)
        ? { type: 'input', dx: m.dx, jump: m.jump, aim: m.aim }
        : null
    case 'fire':
      return isNumber(m.aim) && isNumber(m.power)
        ? { type: 'fire', aim: m.aim, power: m.power }
        : null
    case 'leap':
      return isNumber(m.aim) && isNumber(m.power)
        ? { type: 'leap', aim: m.aim, power: m.power }
        : null
    case 'dig':
      return isNumber(m.aim) ? { type: 'dig', aim: m.aim } : null
    case 'cluster':
      return isNumber(m.aim) && isNumber(m.power)
        ? { type: 'cluster', aim: m.aim, power: m.power }
        : null
    case 'split':
      return { type: 'split' }
    case 'speed':
      return isNumber(m.value) ? { type: 'speed', value: m.value } : null
    case 'spectate':
      return { type: 'spectate' }
    case 'beam':
      return isNumber(m.aim) ? { type: 'beam', aim: m.aim } : null
    case 'endTurn':
      return { type: 'endTurn' }
    case 'leave':
      return { type: 'leave' }
    default:
      return null
  }
}
