import { BLAST_RADIUS } from '@donkeys/shared'

const DURATION_MS = 300

/** Patlamanın hasar yarıçapını kısa süre sönen bir halka olarak gösterir. */
export class ExplosionRenderer {
  private explosions: { x: number; y: number; start: number }[] = []

  add(x: number, y: number) {
    this.explosions.push({ x, y, start: performance.now() })
  }

  clear() {
    this.explosions = []
  }

  draw(ctx: CanvasRenderingContext2D) {
    const now = performance.now()
    this.explosions = this.explosions.filter((e) => now - e.start < DURATION_MS)
    for (const e of this.explosions) {
      const t = (now - e.start) / DURATION_MS // 0 → 1
      ctx.beginPath()
      ctx.arc(e.x, e.y, BLAST_RADIUS * (0.4 + 0.6 * t), 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(167, 123, 243, ${1 - t})`
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }
}
