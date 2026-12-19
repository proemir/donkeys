import {
  GRAVITY,
  GROUND_Y,
  JUMP_SPEED,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  WORLD_WIDTH,
} from './constants.ts'
import type { ClientMessage, Player, PlayerId, ServerMessage, WorldState } from './protocol.ts'

interface Input {
  dx: number
  jump: boolean
}

/** Oyuncunun sunucu tarafındaki fizik durumu (istemciye gönderilmez). */
interface Body {
  vy: number
}

/** Topun zeminde durduğu y (merkez). */
const FLOOR_Y = GROUND_Y - PLAYER_RADIUS

/**
 * Oyun kurallarının tek yeri. Şimdilik tarayıcıda (LocalGameClient),
 * ileride gerçek sunucuda aynen çalışacak.
 */
export class World {
  private players = new Map<PlayerId, Player>()
  private inputs = new Map<PlayerId, Input>()
  private bodies = new Map<PlayerId, Body>()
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
          y: FLOOR_Y,
          aim: 0,
        })
        this.inputs.set(id, { dx: 0, jump: false })
        this.bodies.set(id, { vy: 0 })
        return [{ type: 'joined', playerId: id, state: this.state() }]
      }
      case 'input': {
        const player = from && this.players.get(from)
        if (!player) return []
        if (Number.isFinite(msg.aim)) player.aim = msg.aim
        const dx = Number.isFinite(msg.dx) ? clamp(msg.dx, -1, 1) : 0
        this.inputs.set(player.id, { dx, jump: msg.jump === true })
        return []
      }
    }
  }

  /** Simülasyonu `dt` saniye ilerletir. */
  tick(dt: number) {
    for (const p of this.players.values()) {
      const input = this.inputs.get(p.id)
      const body = this.bodies.get(p.id)
      if (!input || !body) continue

      // yatay hareket
      p.x = clamp(p.x + input.dx * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_WIDTH - PLAYER_RADIUS)

      // zıplama (sadece zemindeyken)
      if (input.jump && p.y >= FLOOR_Y) body.vy = -JUMP_SPEED

      // yerçekimi
      body.vy += GRAVITY * dt
      p.y += body.vy * dt

      // zemin
      if (p.y >= FLOOR_Y) {
        p.y = FLOOR_Y
        body.vy = 0
      }
      // tavan
      if (p.y <= PLAYER_RADIUS) {
        p.y = PLAYER_RADIUS
        body.vy = Math.max(body.vy, 0)
      }
    }
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}
