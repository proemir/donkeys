import {
  CRATER_RADIUS,
  GRAVITY,
  GROUND_Y,
  JUMP_SPEED,
  MUZZLE_DISTANCE,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_STEP_HEIGHT,
  PROJECTILE_RADIUS,
  WORLD_WIDTH,
} from './constants.ts'
import type {
  ClientMessage,
  Crater,
  Player,
  PlayerId,
  Projectile,
  ServerMessage,
  WorldState,
} from './protocol.ts'
import { Terrain } from './terrain.ts'
import { chargeToSpeed } from './weapon.ts'

interface Input {
  dx: number
  jump: boolean
}

/** Oyuncunun sunucu tarafındaki fizik durumu (istemciye gönderilmez). */
interface Body {
  vy: number
}

/** Çarpışma testinde topun çevresinde denenen noktalar. */
const CIRCLE_POINTS = Array.from({ length: 32 }, (_, i) => {
  const a = (i / 32) * Math.PI * 2
  return [Math.cos(a) * PLAYER_RADIUS, Math.sin(a) * PLAYER_RADIUS] as const
})

/**
 * Oyun kurallarının tek yeri. Şimdilik tarayıcıda (LocalGameClient),
 * ileride gerçek sunucuda aynen çalışacak.
 */
export class World {
  private players = new Map<PlayerId, Player>()
  private inputs = new Map<PlayerId, Input>()
  private bodies = new Map<PlayerId, Body>()
  private projectiles: Projectile[] = []
  private terrain = new Terrain()
  private craters: Crater[] = []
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
          y: GROUND_Y - PLAYER_RADIUS - 1,
          aim: 0,
        })
        this.inputs.set(id, { dx: 0, jump: false })
        this.bodies.set(id, { vy: 0 })
        return [
          { type: 'joined', playerId: id, state: this.state(), craters: [...this.craters] },
        ]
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

  /** Simülasyonu `dt` saniye ilerletir. Oluşan olayları (çukur vb.) döndürür. */
  tick(dt: number): ServerMessage[] {
    const events: ServerMessage[] = []

    for (const p of this.players.values()) {
      const input = this.inputs.get(p.id)
      const body = this.bodies.get(p.id)
      if (!input || !body) continue

      const grounded = this.isGrounded(p)
      this.moveX(p, input.dx * PLAYER_SPEED * dt, grounded)

      // zıplama (sadece yere basarken)
      if (input.jump && this.isGrounded(p)) body.vy = -JUMP_SPEED

      body.vy += GRAVITY * dt
      this.moveY(p, body, body.vy * dt)
    }

    // mermiler: oyunculara uyguladığımız aynı yerçekimi
    const alive: Projectile[] = []
    for (const b of this.projectiles) {
      b.vy += GRAVITY * dt
      const dx = b.vx * dt
      const dy = b.vy * dt
      // hızlı mermi zemini atlamasın: yolu küçük adımlarla tara
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2))
      let hit = false
      for (let i = 0; i < steps; i++) {
        b.x += dx / steps
        b.y += dy / steps
        if (this.terrain.isSolid(b.x, b.y)) {
          hit = true
          break
        }
      }
      if (hit) {
        const crater = { x: Math.round(b.x), y: Math.round(b.y), r: CRATER_RADIUS }
        this.terrain.carve(crater.x, crater.y, crater.r)
        this.craters.push(crater)
        events.push({ type: 'crater', ...crater })
        continue
      }
      if (b.x < -PROJECTILE_RADIUS || b.x > WORLD_WIDTH + PROJECTILE_RADIUS) continue
      alive.push(b)
    }
    this.projectiles = alive

    return events
  }

  /** Top (cx, cy) konumunda zemine değiyor mu? */
  private hits(cx: number, cy: number): boolean {
    if (this.terrain.isSolid(cx, cy)) return true
    for (const [ox, oy] of CIRCLE_POINTS) {
      if (this.terrain.isSolid(cx + ox, cy + oy)) return true
    }
    return false
  }

  private isGrounded(p: Player): boolean {
    return this.hits(p.x, p.y + 1)
  }

  /** Yatay hareket: 1 piksellik adımlarla, yerdeyken küçük yokuşları tırmanır. */
  private moveX(p: Player, move: number, grounded: boolean) {
    let remaining = Math.abs(move)
    const dir = Math.sign(move)
    while (remaining > 1e-6) {
      const step = Math.min(1, remaining)
      remaining -= step
      const nx = clamp(p.x + dir * step, PLAYER_RADIUS, WORLD_WIDTH - PLAYER_RADIUS)
      if (!this.hits(nx, p.y)) {
        p.x = nx
        continue
      }
      if (!grounded) break
      let climbed = false
      for (let up = 1; up <= PLAYER_STEP_HEIGHT; up++) {
        if (!this.hits(nx, p.y - up)) {
          p.x = nx
          p.y -= up
          climbed = true
          break
        }
      }
      if (!climbed) break
    }
  }

  /** Dikey hareket: 1 piksellik adımlarla, bir şeye çarpınca durur. */
  private moveY(p: Player, body: Body, move: number) {
    let remaining = Math.abs(move)
    const dir = Math.sign(move)
    while (remaining > 1e-6) {
      const step = Math.min(1, remaining)
      remaining -= step
      const ny = p.y + dir * step
      if (ny < PLAYER_RADIUS || this.hits(p.x, ny)) {
        body.vy = 0
        return
      }
      p.y = ny
    }
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}
