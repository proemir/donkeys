import { PLAYER_RADIUS, type Player } from '@donkeys/shared'

const GUN_LENGTH = 36
const GUN_WIDTH = 10

/** Karakteri çizer: silah (dikdörtgen), top ve isim. */
export class CharacterRenderer {
  draw(ctx: CanvasRenderingContext2D, p: Player) {
    // silah, karakterin kenarından başlar
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.aim)
    ctx.fillStyle = '#bbb'
    ctx.fillRect(PLAYER_RADIUS - 4, -GUN_WIDTH / 2, GUN_LENGTH, GUN_WIDTH)
    ctx.restore()

    // karakter (top)
    ctx.beginPath()
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()

    // isim
    ctx.fillStyle = '#ddd'
    ctx.font = '14px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(p.name, p.x, p.y - PLAYER_RADIUS - 8)
  }
}
