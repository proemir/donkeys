import { BEDROCK_Y, Terrain, WORLD_HEIGHT, WORLD_WIDTH, type Crater, type MapInfo } from '@donkeys/shared'

const BODY = [88, 88, 92]
const SURFACE = [124, 124, 130] // yüzeye yakın açık şerit
const BEDROCK = [52, 52, 56]

/**
 * Zemini çizer. Sunucudaki çukurları sırayla uygulayarak kendi piksel
 * maskesini kurar, görüntüsünü ekran dışı bir canvas'ta tutar: bir çukur
 * açılınca sadece etkilenen bölge yeniden boyanır.
 */
export class TerrainRenderer {
  private terrain: Terrain
  private canvas = document.createElement('canvas')
  private ctx: CanvasRenderingContext2D

  constructor(map: MapInfo) {
    this.terrain = new Terrain(map.seed)
    this.canvas.width = WORLD_WIDTH
    this.canvas.height = WORLD_HEIGHT
    this.ctx = this.canvas.getContext('2d')!
    for (const c of map.craters) this.terrain.carve(c.x, c.y, c.r)
    this.paint(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
  }

  applyCrater(c: Crater) {
    const d = this.terrain.carve(c.x, c.y, c.r)
    const pad = 6 // yüzey şeridi komşu pikselleri de etkiler
    this.paint(d.x0 - pad, d.y0 - pad, d.x1 + pad, d.y1 + pad)
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.drawImage(this.canvas, 0, 0)
  }

  private paint(left: number, top: number, right: number, bottom: number) {
    const x0 = Math.max(0, Math.floor(left))
    const y0 = Math.max(0, Math.floor(top))
    const x1 = Math.min(WORLD_WIDTH, Math.ceil(right))
    const y1 = Math.min(WORLD_HEIGHT, Math.ceil(bottom))
    const w = x1 - x0
    const h = y1 - y0
    if (w <= 0 || h <= 0) return
    const img = this.ctx.createImageData(w, h)
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (!this.terrain.isSolid(x, y)) continue // boş piksel: saydam kalır
        const color =
          y >= BEDROCK_Y ? BEDROCK : !this.terrain.isSolid(x, y - 4) ? SURFACE : BODY
        const i = ((y - y0) * w + (x - x0)) * 4
        img.data[i] = color[0]
        img.data[i + 1] = color[1]
        img.data[i + 2] = color[2]
        img.data[i + 3] = 255
      }
    }
    this.ctx.putImageData(img, x0, y0)
  }
}
