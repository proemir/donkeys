import {
  CLUSTER_SPEED_FACTOR,
  GRAVITY,
  MUZZLE_DISTANCE,
  powerToLeapSpeed,
  powerToSpeed,
  type Player,
} from '@donkeys/shared'

/** Gösterilen yolun yay uzunluğu (tamamı değil, sadece ilk kısmı). */
const PATH_LENGTH = 170
const DOT_SPACING = 9
const SIM_DT = 1 / 120

/**
 * Güç ve yol göstergesi: silahın ucundan, merminin gideceği eğriyi (yerçekimiyle) ilk
 * PATH_LENGTH piksel kadar noktalı gösterir. Mor kısım güç oranı kadar uzar.
 * Uzak zıplamada eğri karakter merkezinden, zıplama hızıyla başlar.
 */
export class ChargeBar {
  draw(ctx: CanvasRenderingContext2D, p: Player, ratio: number, kind: 'shot' | 'leap' | 'cluster' = 'shot') {
    const dirX = Math.cos(p.aim)
    const dirY = Math.sin(p.aim)
    const speed =
      kind === 'leap'
        ? powerToLeapSpeed(ratio)
        : powerToSpeed(ratio) * (kind === 'cluster' ? CLUSTER_SPEED_FACTOR : 1)
    const start = kind === 'leap' ? 0 : MUZZLE_DISTANCE + 4
    let x = p.x + dirX * start
    let y = p.y + dirY * start
    let vx = dirX * speed
    let vy = dirY * speed

    // yolu çiz: yay uzunluğu boyunca eşit aralıklı noktalar, ilk ratio kısmı mor
    let travelled = 0
    let nextDot = 0
    ctx.save()
    while (travelled < PATH_LENGTH) {
      if (travelled >= nextDot) {
        const solid = travelled <= PATH_LENGTH * ratio
        const fade = 1 - (travelled / PATH_LENGTH) * 0.6
        ctx.beginPath()
        ctx.arc(x, y, solid ? 2 : 1.5, 0, Math.PI * 2)
        ctx.fillStyle = solid ? `rgba(167, 123, 243, ${fade})` : `rgba(255, 255, 255, ${0.28 * fade})`
        ctx.fill()
        nextDot += DOT_SPACING
      }
      vy += GRAVITY * SIM_DT
      const nx = x + vx * SIM_DT
      const ny = y + vy * SIM_DT
      travelled += Math.hypot(nx - x, ny - y)
      x = nx
      y = ny
    }
    ctx.restore()
  }
}
