import {
  PLAYER_RADIUS,
  PLAYER_SPEED,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants.ts'
import type { ClientMessage, Player, PlayerId, ServerMessage, WorldState } from './protocol.ts'

interface Input {
  dx: number
  dy: number
}

/**
 * Oyun kurallarının tek yeri. Şimdilik tarayıcıda (LocalGameClient),
 * ileride gerçek sunucuda aynen çalışacak.
 */
export class World {
  private players = new Map<PlayerId, Player>()
  private inputs = new Map<PlayerId, Input>()
  private nextId = 1

  state(): WorldState {
    return { players: [...this.players.values()].map((p) => ({ ...p })) }
  }

  /** `from`: mesajı gönderen oyuncu (bağlantıdan bilinir), join için null. */
  handle(from: PlayerId | null, msg: ClientMessage): ServerMessage[] {
    switch (msg.type) {
      case 'join': {
        const id = String(this.nextId++)
        this.players.set(id, {
          id,
          name: msg.name.trim().slice(0, 16),
          x: WORLD_WIDTH / 2,
          y: WORLD_HEIGHT / 2,
          aim: 0,
        })
        this.inputs.set(id, { dx: 0, dy: 0 })
        return [{ type: 'joined', playerId: id, state: this.state() }]
      }
      case 'input': {
        const player = from && this.players.get(from)
        if (!player) return []
        if (Number.isFinite(msg.aim)) player.aim = msg.aim
        let dx = Number.isFinite(msg.dx) ? Math.max(-1, Math.min(1, msg.dx)) : 0
        let dy = Number.isFinite(msg.dy) ? Math.max(-1, Math.min(1, msg.dy)) : 0
        const len = Math.hypot(dx, dy)
        if (len > 1) {
          dx /= len
          dy /= len
        }
        this.inputs.set(player.id, { dx, dy })
        return []
      }
    }
  }

  /** Simülasyonu `dt` saniye ilerletir. */
  tick(dt: number) {
    for (const p of this.players.values()) {
      const input = this.inputs.get(p.id)
      if (!input) continue
      p.x = clamp(p.x + input.dx * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_WIDTH - PLAYER_RADIUS)
      p.y = clamp(p.y + input.dy * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_HEIGHT - PLAYER_RADIUS)
    }
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}
