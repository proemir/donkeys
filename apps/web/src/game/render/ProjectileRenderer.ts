import { PROJECTILE_RADIUS, type Projectile } from '@donkeys/shared'

export class ProjectileRenderer {
  draw(ctx: CanvasRenderingContext2D, projectiles: Projectile[]) {
    ctx.fillStyle = '#a77bf3'
    for (const b of projectiles) {
      ctx.beginPath()
      ctx.arc(b.x, b.y, PROJECTILE_RADIUS, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
