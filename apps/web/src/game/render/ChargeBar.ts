import { PLAYER_RADIUS, type Player } from '@donkeys/shared'

/** Atış şarj göstergesi: karakterin üstünde dolan çubuk. */
export class ChargeBar {
  draw(ctx: CanvasRenderingContext2D, p: Player, ratio: number) {
    const w = 26
    const x = p.x - w / 2
    const y = p.y - PLAYER_RADIUS - 36
    ctx.fillStyle = '#333'
    ctx.fillRect(x, y, w, 4)
    ctx.fillStyle = '#a77bf3'
    ctx.fillRect(x, y, w * ratio, 4)
  }
}
