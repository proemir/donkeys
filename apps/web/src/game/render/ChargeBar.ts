import { PLAYER_RADIUS, type Player } from '@donkeys/shared'

/** Atış şarj göstergesi: karakterin üstünde dolan çubuk. */
export class ChargeBar {
  draw(ctx: CanvasRenderingContext2D, p: Player, ratio: number) {
    const w = 44
    const x = p.x - w / 2
    const y = p.y - PLAYER_RADIUS - 30
    ctx.fillStyle = '#333'
    ctx.fillRect(x, y, w, 6)
    ctx.fillStyle = '#f2c14e'
    ctx.fillRect(x, y, w * ratio, 6)
  }
}
