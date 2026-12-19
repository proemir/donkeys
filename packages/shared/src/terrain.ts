import { BEDROCK_Y, WORLD_HEIGHT, WORLD_WIDTH } from './constants.ts'
import { generateHeights } from './mapgen.ts'

/**
 * Piksel maskesi: dünyanın her pikseli ya dolu (toprak) ya boş.
 * Başlangıç şekli seed'den üretilen dağlık bir yüzeydir, sonra `carve` ile
 * daire şeklinde oyulur. Sunucu ve istemci aynı seed'i ve aynı `crater`
 * olaylarını sırayla uygulayarak aynı haritayı elde eder.
 */
export class Terrain {
  private cells = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT)

  constructor(seed: number) {
    const heights = generateHeights(seed)
    for (let x = 0; x < WORLD_WIDTH; x++) {
      for (let y = heights[x]; y < WORLD_HEIGHT; y++) this.cells[y * WORLD_WIDTH + x] = 1
    }
  }

  isSolid(x: number, y: number): boolean {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    if (yi >= WORLD_HEIGHT) return true // dünyanın altı hep dolu
    if (xi < 0 || xi >= WORLD_WIDTH || yi < 0) return false
    return this.cells[yi * WORLD_WIDTH + xi] === 1
  }

  /** x sütununda yukarıdan aşağı ilk dolu pikselin y'si (karakteri yerleştirmek için). */
  surfaceY(x: number): number {
    for (let y = 0; y < WORLD_HEIGHT; y++) {
      if (this.isSolid(x, y)) return y
    }
    return WORLD_HEIGHT
  }

  /** (cx, cy) merkezli r yarıçaplı daireyi boşaltır. Kırılmaz katmana dokunmaz. */
  carve(cx: number, cy: number, r: number) {
    const y0 = Math.max(0, Math.floor(cy - r))
    const y1 = Math.min(BEDROCK_Y - 1, Math.ceil(cy + r))
    const x0 = Math.max(0, Math.floor(cx - r))
    const x1 = Math.min(WORLD_WIDTH - 1, Math.ceil(cx + r))
    const r2 = r * r
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx
        const dy = y + 0.5 - cy
        if (dx * dx + dy * dy <= r2) this.cells[y * WORLD_WIDTH + x] = 0
      }
    }
  }
}
