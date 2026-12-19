import { BEAM_VISIBLE_TIME } from '@donkeys/shared'

/** Kamehameha ışınını kısa süre sönen mavi bir dikdörtgen olarak çizer. */
export class BeamRenderer {
  private beams: { x: number; y: number; angle: number; length: number; halfWidth: number; start: number }[] = []

  add(x: number, y: number, angle: number, length: number, halfWidth: number) {
    this.beams.push({ x, y, angle, length, halfWidth, start: performance.now() })
  }

  clear() {
    this.beams = []
  }

  draw(ctx: CanvasRenderingContext2D) {
    const now = performance.now()
    this.beams = this.beams.filter((b) => now - b.start < BEAM_VISIBLE_TIME * 1000)
    for (const b of this.beams) {
      const t = (now - b.start) / (BEAM_VISIBLE_TIME * 1000) // 0 → 1
      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.rotate(b.angle)
      ctx.globalAlpha = 1 - t * t
      // dış parıltı + parlak çekirdek
      ctx.fillStyle = '#3b82f6'
      ctx.fillRect(0, -b.halfWidth, b.length, b.halfWidth * 2)
      ctx.fillStyle = '#bfdbfe'
      ctx.fillRect(0, -b.halfWidth * 0.4, b.length, b.halfWidth * 0.8)
      ctx.restore()
    }
  }
}
