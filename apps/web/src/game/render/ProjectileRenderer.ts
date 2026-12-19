import { PROJECTILE_RADIUS, type Projectile } from '@donkeys/shared'

export class ProjectileRenderer {
  draw(ctx: CanvasRenderingContext2D, projectiles: Projectile[]) {
    for (const b of projectiles) {
      ctx.beginPath()
      if (b.kind === 'cluster') {
        // parçalanabilir mermi: içi boş, büyükçe halka
        ctx.arc(b.x, b.y, PROJECTILE_RADIUS + 2, 0, Math.PI * 2)
        ctx.strokeStyle = '#a77bf3'
        ctx.lineWidth = 2
        ctx.stroke()
      } else {
        ctx.arc(b.x, b.y, b.kind === 'piece' ? PROJECTILE_RADIUS - 1 : PROJECTILE_RADIUS, 0, Math.PI * 2)
        ctx.fillStyle = '#a77bf3'
        ctx.fill()
      }
    }
  }
}
