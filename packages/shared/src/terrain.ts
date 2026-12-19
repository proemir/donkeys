import { BEDROCK_Y, GROUND_Y, WORLD_HEIGHT, WORLD_WIDTH } from './constants.ts'

/**
 * Piksel maskesi: dünyanın her pikseli ya dolu (toprak) ya boş.
 * Başlangıçta düz bir zemin var, `carve` ile daire şeklinde oyulur.
 * Sunucu ve istemci aynı kodu kullanır; istemci sunucudaki `crater`
 * olaylarını sırayla uygulayarak aynı haritayı elde eder.
 */
export class Terrain {
  private cells = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT)

  constructor() {
    this.cells.fill(1, GROUND_Y * WORLD_WIDTH)
  }

  isSolid(x: number, y: number): boolean {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    if (yi >= WORLD_HEIGHT) return true // dünyanın altı hep dolu
    if (xi < 0 || xi >= WORLD_WIDTH || yi < 0) return false
    return this.cells[yi * WORLD_WIDTH + xi] === 1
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
