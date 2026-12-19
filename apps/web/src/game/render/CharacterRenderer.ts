import { PLAYER_MAX_HP, PLAYER_RADIUS, type Player } from '@donkeys/shared'

const GUN_LENGTH = 18
const GUN_WIDTH = 5

/**
 * Karakteri çizer: silah (dikdörtgen), beyaz halka, içinde can göstergesi
 * (dolu daire) ve isim. Can azaldıkça iç daire küçülür, yeşilden kırmızıya döner.
 * Ölü karakterler çizilmez.
 */
export class CharacterRenderer {
  /** `isCurrent`: sıra bu karakterde, üstünde küçük bir ok gösterilir. */
  draw(ctx: CanvasRenderingContext2D, p: Player, isCurrent = false) {
    if (p.hp <= 0) return
    const health = Math.min(1, p.hp / PLAYER_MAX_HP)

    // silah, karakterin kenarından başlar
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.aim)
    const tint = p.color ?? '#fff' // mayhem'de her karakterin kendi rengi
    ctx.fillStyle = tint
    ctx.fillRect(PLAYER_RADIUS - 2, -GUN_WIDTH / 2, GUN_LENGTH, GUN_WIDTH)
    ctx.restore()

    // can: iç daire (hue 120 = yeşil → 0 = kırmızı)
    ctx.beginPath()
    ctx.arc(p.x, p.y, (PLAYER_RADIUS - 1) * health, 0, Math.PI * 2)
    ctx.fillStyle = `hsl(${Math.round(120 * health)}, 75%, 48%)`
    ctx.fill()

    // karakter: içi boş beyaz halka
    ctx.beginPath()
    ctx.arc(p.x, p.y, PLAYER_RADIUS - 1, 0, Math.PI * 2)
    ctx.strokeStyle = tint
    ctx.lineWidth = 2
    ctx.stroke()

    // isim
    ctx.fillStyle = p.color ?? '#ddd'
    ctx.font = '11px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(p.name, p.x, p.y - PLAYER_RADIUS - 6)

    if (isCurrent) {
      const y = p.y - PLAYER_RADIUS - 24
      ctx.beginPath()
      ctx.moveTo(p.x - 5, y)
      ctx.lineTo(p.x + 5, y)
      ctx.lineTo(p.x, y + 7)
      ctx.closePath()
      ctx.fillStyle = '#a77bf3'
      ctx.fill()
    }
  }
}
