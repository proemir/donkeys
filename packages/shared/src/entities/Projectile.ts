import { GRAVITY, PROJECTILE_RADIUS, WORLD_HEIGHT, WORLD_WIDTH } from '../constants.ts'
import type { PlayerId, Projectile as ProjectileState } from '../protocol.ts'
import type { Terrain } from '../terrain.ts'

/** flying: uçuyor, hit: zemine çarptı, out: dünyanın yanından ya da altından çıktı */
export type ProjectileStatus = 'flying' | 'hit' | 'out'

export class Projectile {
  readonly id: string
  readonly owner: PlayerId
  x: number
  y: number
  private vx: number
  private vy: number

  constructor(id: string, owner: PlayerId, x: number, y: number, vx: number, vy: number) {
    this.id = id
    this.owner = owner
    this.x = x
    this.y = y
    this.vx = vx
    this.vy = vy
  }

  /** `dt` saniye ilerletir. Oyunculara uygulanan aynı yerçekimi etki eder. */
  step(dt: number, terrain: Terrain): ProjectileStatus {
    this.vy += GRAVITY * dt
    const dx = this.vx * dt
    const dy = this.vy * dt
    // hızlı mermi zemini atlamasın: yolu küçük adımlarla tara
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2))
    for (let i = 0; i < steps; i++) {
      this.x += dx / steps
      this.y += dy / steps
      if (terrain.isSolid(this.x, this.y)) return 'hit'
    }
    if (this.x < -PROJECTILE_RADIUS || this.x > WORLD_WIDTH + PROJECTILE_RADIUS) return 'out'
    if (this.y > WORLD_HEIGHT + PROJECTILE_RADIUS) return 'out' // zemin yoksa ekranın altına düşer
    return 'flying'
  }

  toState(): ProjectileState {
    return { id: this.id, owner: this.owner, x: this.x, y: this.y, vx: this.vx, vy: this.vy }
  }
}
