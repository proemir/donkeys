import {
  GRAVITY,
  GROUND_Y,
  JUMP_SPEED,
  MUZZLE_DISTANCE,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PROJECTILE_RADIUS,
  WORLD_WIDTH,
} from './constants.ts'
import type {
  ClientMessage,
  Player,
  PlayerId,
  Projectile,
  ServerMessage,
  WorldState,
} from './protocol.ts'
import { chargeToSpeed } from './weapon.ts'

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
  private projectiles: Projectile[] = []
  private nextId = 1
  private nextProjectileId = 1

  state(): WorldState {
    return {
      players: [...this.players.values()].map((p) => ({ ...p })),
      projectiles: this.projectiles.map((p) => ({ ...p })),
    }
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
      case 'fire': {
        const player = from && this.players.get(from)
        if (!player || !Number.isFinite(msg.aim)) return []
        const speed = chargeToSpeed(msg.charge)
        const cos = Math.cos(msg.aim)
        const sin = Math.sin(msg.aim)
        player.aim = msg.aim
        this.projectiles.push({
          id: `b${this.nextProjectileId++}`,
          owner: player.id,
          x: player.x + cos * MUZZLE_DISTANCE,
          y: player.y + sin * MUZZLE_DISTANCE,
          vx: cos * speed,
          vy: sin * speed,
        })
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

    // mermiler: oyunculara uyguladığımız aynı yerçekimi
    for (const b of this.projectiles) {
      b.vy += GRAVITY * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
    }
    this.projectiles = this.projectiles.filter(
      (b) =>
        b.y + PROJECTILE_RADIUS < GROUND_Y &&
        b.x > -PROJECTILE_RADIUS &&
        b.x < WORLD_WIDTH + PROJECTILE_RADIUS,
    )
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}
