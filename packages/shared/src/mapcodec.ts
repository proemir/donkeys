import { WORLD_HEIGHT, WORLD_WIDTH } from './constants.ts'

/** Çizilmiş harita: zemin maskesi (kodlanmış) ve oyuncuların doğabileceği noktalar. */
export interface CustomMap {
  /** `encodeMask` çıktısı: WORLD_WIDTH × WORLD_HEIGHT piksel, satır satır. */
  mask: string
  /** Doğma noktaları (dünya pikseli). Boşsa rastgele yerlerde doğulur. */
  spawns: { x: number; y: number }[]
}

/** Bir haritada en fazla doğma noktası (oda en fazla 8 kişi). */
export const MAX_SPAWNS = 8

const SIZE = WORLD_WIDTH * WORLD_HEIGHT

/**
 * Maskeyi kısa bir metne çevirir (ağdan göndermek ve kaydetmek için): satır satır
 * art arda gelen aynı piksellerin uzunlukları, 36 tabanında, virgülle. İlk sayı boş piksellerdir.
 */
export function encodeMask(cells: Uint8Array): string {
  const runs: string[] = []
  let current = 0
  let length = 0
  for (let i = 0; i < SIZE; i++) {
    const v = cells[i] === 1 ? 1 : 0
    if (v === current) {
      length++
    } else {
      runs.push(length.toString(36))
      current = v
      length = 1
    }
  }
  runs.push(length.toString(36))
  return runs.join(',')
}

/** `encodeMask`'ın tersi. Bozuk ya da boyutu tutmayan veride null. */
export function decodeMask(text: string): Uint8Array | null {
  if (typeof text !== 'string' || text.length === 0) return null
  const cells = new Uint8Array(SIZE)
  let i = 0
  let value = 0
  for (const part of text.split(',')) {
    const length = parseInt(part, 36)
    if (!Number.isFinite(length) || length < 0 || i + length > SIZE) return null
    if (value === 1) cells.fill(1, i, i + length)
    i += length
    value ^= 1
  }
  return i === SIZE ? cells : null
}
