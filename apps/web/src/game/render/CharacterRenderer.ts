import { PLAYER_RADIUS, type Player } from '@donkeys/shared'

const GUN_LENGTH = 18
const GUN_WIDTH = 5

/** Karakteri çizer: silah (dikdörtgen), top ve isim. */
export class CharacterRenderer {
  draw(ctx: CanvasRenderingContext2D, p: Player) {
    // silah, karakterin kenarından başlar
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.aim)
    ctx.fillStyle = '#fff'
    ctx.fillRect(PLAYER_RADIUS - 2, -GUN_WIDTH / 2, GUN_LENGTH, GUN_WIDTH)
    ctx.restore()

    // karakter: içi boş beyaz daire
    ctx.beginPath()
    ctx.arc(p.x, p.y, PLAYER_RADIUS - 1, 0, Math.PI * 2)
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2
    ctx.stroke()

    // isim
    ctx.fillStyle = '#ddd'
    ctx.font = '11px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(p.name, p.x, p.y - PLAYER_RADIUS - 6)
  }
}
