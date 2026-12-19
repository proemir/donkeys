import { WORLD_HEIGHT, WORLD_WIDTH } from './constants.ts'

/** Ortalama zemin yüksekliği (y). Dağlar bunun üstüne, vadiler altına çıkar. */
const BASE_Y = 480
/** En yüksek tepe ile en alçak vadinin sınırı. */
const MIN_Y = 150
const MAX_Y = WORLD_HEIGHT - 60

/** Her katman: dalga boyu (piksel) ve genlik (piksel). Büyükten küçüğe: dağ → tepe → pürüz. */
const OCTAVES = [
  { period: 640, amplitude: 150 },
  { period: 320, amplitude: 80 },
  { period: 160, amplitude: 40 },
  { period: 80, amplitude: 18 },
  { period: 36, amplitude: 7 },
]

/** Aynı seed her zaman aynı sayı dizisini üretir (sunucu ve istemci aynı haritayı kurar). */
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Seed'den her x sütunu için zeminin başladığı y değerini üretir
 * (katmanlı değer gürültüsü). Küçük y = yüksek tepe.
 */
export function generateHeights(seed: number): Int16Array {
  const rng = mulberry32(seed)
  const heights = new Float64Array(WORLD_WIDTH).fill(BASE_Y)

  for (const { period, amplitude } of OCTAVES) {
    const lattice = Array.from({ length: Math.ceil(WORLD_WIDTH / period) + 2 }, () => rng() * 2 - 1)
    for (let x = 0; x < WORLD_WIDTH; x++) {
      const t = x / period
      const i = Math.floor(t)
      const f = t - i
      const smooth = f * f * (3 - 2 * f)
      const v = lattice[i] + (lattice[i + 1] - lattice[i]) * smooth
      heights[x] -= v * amplitude
    }
  }

  const out = new Int16Array(WORLD_WIDTH)
  for (let x = 0; x < WORLD_WIDTH; x++) {
    out[x] = Math.round(Math.max(MIN_Y, Math.min(MAX_Y, heights[x])))
  }
  return out
}
