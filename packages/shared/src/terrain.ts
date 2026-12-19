import { DEBRIS_MAX_SIZE, WORLD_HEIGHT, WORLD_WIDTH } from './constants.ts'
import { generateHeights } from './mapgen.ts'

/** Değişen bölgenin sınırları (piksel, x1/y1 dahil değil). Yeniden boyamak için. */
export interface DirtyRect {
  x0: number
  y0: number
  x1: number
  y1: number
}

/**
 * Piksel maskesi: dünyanın her pikseli ya dolu (toprak) ya boş.
 * Başlangıç şekli seed'den üretilen dağlık bir yüzeydir, sonra `carve` ile
 * daire şeklinde oyulur. Sunucu ve istemci aynı seed'i ve aynı `crater`
 * olaylarını sırayla uygulayarak aynı haritayı elde eder.
 */
export class Terrain {
  private cells = new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT)
  /** Kopan parça aramasında hangi piksel hangi taramada görüldü (her seferinde sıfırlamamak için). */
  private mark = new Uint32Array(WORLD_WIDTH * WORLD_HEIGHT)
  private markCounter = 0

  /** `mask` verilirse (çizilmiş harita) başlangıç şekli odur, seed kullanılmaz. */
  constructor(seed: number, mask?: Uint8Array | null) {
    if (mask) {
      this.cells.set(mask)
      return
    }
    const heights = generateHeights(seed)
    for (let x = 0; x < WORLD_WIDTH; x++) {
      for (let y = heights[x]; y < WORLD_HEIGHT; y++) this.cells[y * WORLD_WIDTH + x] = 1
    }
  }

  /** Haritanın şu anki piksel maskesinin kopyası (1 = toprak). */
  toMask(): Uint8Array {
    return this.cells.slice()
  }

  isSolid(x: number, y: number): boolean {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    // ekranın dışı (alt, yanlar, üst) boş: zemin tamamen oyulursa oyuncu aşağı düşer
    if (xi < 0 || xi >= WORLD_WIDTH || yi < 0 || yi >= WORLD_HEIGHT) return false
    return this.cells[yi * WORLD_WIDTH + xi] === 1
  }

  /** Çukuru uygular: daire ya da ışın (dikdörtgen). Değişen bölgeyi döndürür. */
  carveCrater(c: { x: number; y: number; r: number; a?: number; len?: number }): DirtyRect {
    if (c.len !== undefined && c.a !== undefined) return this.carveBeam(c.x, c.y, c.a, c.len, c.r)
    return this.carve(c.x, c.y, c.r)
  }

  /** (ox, oy)'den angle yönünde length uzunlukta, yarı kalınlığı halfWidth dikdörtgeni siler. */
  carveBeam(ox: number, oy: number, angle: number, length: number, halfWidth: number): DirtyRect {
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const ex = ox + cos * length
    const ey = oy + sin * length
    const pad = halfWidth + 1
    const x0 = Math.max(0, Math.floor(Math.min(ox, ex) - pad))
    const x1 = Math.min(WORLD_WIDTH - 1, Math.ceil(Math.max(ox, ex) + pad))
    const y0 = Math.max(0, Math.floor(Math.min(oy, ey) - pad))
    const y1 = Math.min(WORLD_HEIGHT - 1, Math.ceil(Math.max(oy, ey) + pad))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - ox
        const dy = y + 0.5 - oy
        const along = dx * cos + dy * sin
        const across = -dx * sin + dy * cos
        if (along >= 0 && along <= length && Math.abs(across) <= halfWidth) {
          this.cells[y * WORLD_WIDTH + x] = 0
        }
      }
    }
    const dirty = { x0, y0, x1: x1 + 1, y1: y1 + 1 }
    this.removeDebris(x0 - 1, y0 - 1, x1 + 1, y1 + 1, dirty)
    return dirty
  }

  /** Dairenin içinde kaç dolu piksel var (kazmanın boşa gidip gitmeyeceğini anlamak için). */
  countSolid(cx: number, cy: number, r: number): number {
    const r2 = r * r
    let count = 0
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(WORLD_HEIGHT - 1, Math.ceil(cy + r)); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(WORLD_WIDTH - 1, Math.ceil(cx + r)); x++) {
        const dx = x + 0.5 - cx
        const dy = y + 0.5 - cy
        if (dx * dx + dy * dy <= r2 && this.cells[y * WORLD_WIDTH + x] === 1) count++
      }
    }
    return count
  }

  /** x sütununda yukarıdan aşağı ilk dolu pikselin y'si (karakteri yerleştirmek için). */
  surfaceY(x: number): number {
    for (let y = 0; y < WORLD_HEIGHT; y++) {
      if (this.isSolid(x, y)) return y
    }
    return WORLD_HEIGHT
  }

  /**
   * (cx, cy) merkezli r yarıçaplı daireyi boşaltır.
   * Ana zeminden kopan küçük parçalar da silinir. Değişen bölgeyi döndürür.
   */
  carve(cx: number, cy: number, r: number): DirtyRect {
    const y0 = Math.max(0, Math.floor(cy - r))
    const y1 = Math.min(WORLD_HEIGHT - 1, Math.ceil(cy + r))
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
    const dirty = { x0, y0, x1: x1 + 1, y1: y1 + 1 }
    this.removeDebris(x0 - 1, y0 - 1, x1 + 1, y1 + 1, dirty)
    return dirty
  }

  /**
   * Verilen bölgedeki dolu piksellerden, dünyanın altına (yani ana zemine)
   * bağlı olmayan ve DEBRIS_MAX_SIZE'dan küçük bağlı parçaları siler.
   */
  private removeDebris(left: number, top: number, right: number, bottom: number, dirty: DirtyRect) {
    const keep = ++this.markCounter
    const cells = this.cells
    const mark = this.mark
    const W = WORLD_WIDTH

    for (let sy = Math.max(0, top); sy <= Math.min(WORLD_HEIGHT - 1, bottom); sy++) {
      for (let sx = Math.max(0, left); sx <= Math.min(W - 1, right); sx++) {
        const start = sy * W + sx
        if (cells[start] !== 1 || mark[start] === keep) continue

        // Bu pikselden başlayıp bağlı parçayı tara (4 yönlü). Büyükse/yere bağlıysa bırak.
        const id = ++this.markCounter
        const list = [start]
        const stack = [start]
        mark[start] = id
        let anchored = false
        while (stack.length > 0 && !anchored) {
          const i = stack.pop()!
          const x = i % W
          const y = (i - x) / W
          if (y >= WORLD_HEIGHT - 1) {
            anchored = true
            break
          }
          const neighbors = [
            x > 0 ? i - 1 : -1,
            x < W - 1 ? i + 1 : -1,
            y > 0 ? i - W : -1,
            i + W,
          ]
          for (const n of neighbors) {
            if (n < 0) continue
            if (n >= cells.length) continue // dünyanın altı
            if (cells[n] !== 1 || mark[n] === id) continue
            if (mark[n] === keep) {
              anchored = true // zaten "bağlı" bulunmuş bir parçaya değdi
              break
            }
            mark[n] = id
            list.push(n)
            stack.push(n)
          }
          if (list.length > DEBRIS_MAX_SIZE) anchored = true
        }

        if (anchored) {
          for (const i of list) mark[i] = keep
        } else {
          for (const i of list) {
            cells[i] = 0
            const x = i % W
            const y = (i - x) / W
            dirty.x0 = Math.min(dirty.x0, x)
            dirty.x1 = Math.max(dirty.x1, x + 1)
            dirty.y0 = Math.min(dirty.y0, y)
            dirty.y1 = Math.max(dirty.y1, y + 1)
          }
        }
      }
    }
  }
}
