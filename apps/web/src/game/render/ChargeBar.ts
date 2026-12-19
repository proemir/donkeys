import { MUZZLE_DISTANCE, type Player } from '@donkeys/shared'

const FULL_LENGTH = 70

/**
 * Güç göstergesi: silahın ucundan nişan yönünde uzanan çizgi. Güç arttıkça mor kısım
 * uzar, soluk iz tam gücün nereye ulaşacağını gösterir (nişan almayı kolaylaştırır).
 */
export class ChargeBar {
  draw(ctx: CanvasRenderingContext2D, p: Player, ratio: number) {
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.aim)
    ctx.lineCap = 'round'

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(MUZZLE_DISTANCE + 4, 0)
    ctx.lineTo(MUZZLE_DISTANCE + 4 + FULL_LENGTH, 0)
    ctx.stroke()

    if (ratio > 0) {
      ctx.strokeStyle = '#a77bf3'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(MUZZLE_DISTANCE + 4, 0)
      ctx.lineTo(MUZZLE_DISTANCE + 4 + FULL_LENGTH * ratio, 0)
      ctx.stroke()
    }
    ctx.restore()
  }
}
