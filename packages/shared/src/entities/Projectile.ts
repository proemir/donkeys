import { CLUSTER_PIECE_STRENGTH, GRAVITY, PLAYER_RADIUS, PROJECTILE_RADIUS, WORLD_HEIGHT, WORLD_WIDTH } from '../constants.ts'
import type { PlayerId, Projectile as ProjectileState, ProjectileKind } from '../protocol.ts'
import type { Terrain } from '../terrain.ts'

/** flying: uçuyor, hit: zemine ya da bir karaktere çarptı, out: dünyanın yanından ya da altından çıktı */
export type ProjectileStatus = 'flying' | 'hit' | 'out'

export class Projectile {
  readonly id: string
  readonly owner: PlayerId
  readonly kind: ProjectileKind
  x: number
  y: number
  private vx: number
  private vy: number

  constructor(
    id: string,
    owner: PlayerId,
    x: number,
    y: number,
    vx: number,
    vy: number,
    kind: ProjectileKind = 'normal',
  ) {
    this.kind = kind
    this.id = id
    this.owner = owner
    this.x = x
    this.y = y
    this.vx = vx
    this.vy = vy
  }

  /** Hasar, patlama ve çukur boyutu çarpanı: parçalar normal mermiin %30'u. */
  get strength(): number {
    return this.kind === 'piece' ? CLUSTER_PIECE_STRENGTH : 1
  }

  get velocity(): { x: number; y: number } {
    return { x: this.vx, y: this.vy }
  }

  /**
   * `dt` saniye ilerletir. Oyunculara uygulanan aynı yerçekimi etki eder.
   * `targets`: mermiyi durduran karakterler (hitbox: PLAYER_RADIUS + PROJECTILE_RADIUS daire).
   */
  step(dt: number, terrain: Terrain, targets: readonly { x: number; y: number }[] = []): ProjectileStatus {
    this.vy += GRAVITY * dt
    const dx = this.vx * dt
    const dy = this.vy * dt
    // hızlı mermi zemini atlamasın: yolu küçük adımlarla tara
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2))
    for (let i = 0; i < steps; i++) {
      this.x += dx / steps
      this.y += dy / steps
      if (terrain.isSolid(this.x, this.y)) return 'hit'
      for (const t of targets) {
        if (Math.hypot(t.x - this.x, t.y - this.y) <= PLAYER_RADIUS + PROJECTILE_RADIUS) return 'hit'
      }
    }
    if (this.x < -PROJECTILE_RADIUS || this.x > WORLD_WIDTH + PROJECTILE_RADIUS) return 'out'
    if (this.y > WORLD_HEIGHT + PROJECTILE_RADIUS) return 'out' // zemin yoksa ekranın altına düşer
    return 'flying'
  }

  toState(): ProjectileState {
    return { id: this.id, kind: this.kind, owner: this.owner, x: this.x, y: this.y, vx: this.vx, vy: this.vy }
  }
}
