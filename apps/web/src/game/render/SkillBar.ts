import { LEAPS_PER_TURN, WORLD_WIDTH } from '@donkeys/shared'

export type Skill = 'weapon' | 'leap' | 'dig' | 'beam' | 'cluster'

const CHIP_Y = 46
const CHIP_H = 26
const GAP = 8
const PURPLE = '#a77bf3'

/** Hangi skill şu an kullanılamıyor (karartılır). */
export interface SkillAvailability {
  weapon: boolean
  leap: boolean
  dig: boolean
  beam: boolean
  cluster: boolean
}

/** Çubuktaki bir skill kutusu, dünya koordinatında. */
export interface SkillChip {
  skill: Skill
  label: string
  x: number
  y: number
  w: number
  h: number
}

/**
 * Kutuların yerleşimi. Çizim ve tıklama/dokunma testi aynı yerleşimi kullanır.
 * `scale`: mobilde parmakla seçilebilsin diye çubuk büyütülür.
 */
export function layoutSkillBar(digsLeft: number, clustersLeft: number, scale = 1): SkillChip[] {
  const defs: { skill: Skill; label: string; width: number }[] = [
    { skill: 'weapon', label: '1  Silah', width: 84 },
    { skill: 'leap', label: '2  Zıplama', width: 84 + LEAPS_PER_TURN * 18 },
    { skill: 'dig', label: `3  Kazma  ×${digsLeft}`, width: 112 },
    { skill: 'beam', label: '4  Kamehameha', width: 126 },
    { skill: 'cluster', label: `5  Parçalanan  ×${clustersLeft}`, width: 142 },
  ]
  const total = (defs.reduce((sum, c) => sum + c.width, 0) + GAP * (defs.length - 1)) * scale
  let x = (WORLD_WIDTH - total) / 2
  return defs.map((d) => {
    const chip = { skill: d.skill, label: d.label, x, y: CHIP_Y, w: d.width * scale, h: CHIP_H * scale }
    x += (d.width + GAP) * scale
    return chip
  })
}

/** (x, y) noktasındaki skill; kutuların biraz dışı da sayılır (parmak için pay). */
export function skillAt(chips: SkillChip[], x: number, y: number): Skill | null {
  const padX = GAP / 2
  const padY = 10
  const hit = chips.find(
    (c) => x >= c.x - padX && x <= c.x + c.w + padX && y >= c.y - padY && y <= c.y + c.h + padY,
  )
  return hit?.skill ?? null
}

/**
 * Üst ortada skill çubuğu: [1 Silah] [2 Zıplama ● ●].
 * Seçili skill mor çerçeveli, kullanılamayanlar karartılır. Zıplama hakkı kalan
 * kadar dolu daire gösterir. Kutulara tıklayarak/dokunarak da seçilir.
 */
export function drawSkillBar(
  ctx: CanvasRenderingContext2D,
  chips: SkillChip[],
  selected: Skill,
  available: SkillAvailability,
  leapsLeft: number,
  scale = 1,
) {
  ctx.save()
  ctx.font = `${13 * scale}px system-ui, sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  for (const chip of chips) {
    const usable = available[chip.skill]
    const active = chip.skill === selected // seçim kullanılamasa da görünür kalır, sadece karartılır
    const midY = chip.y + chip.h / 2

    ctx.globalAlpha = usable ? 1 : 0.3 // kullanılamayan skill karartılır
    ctx.beginPath()
    ctx.roundRect(chip.x, chip.y, chip.w, chip.h, 6 * scale)
    ctx.fillStyle = active ? 'rgba(167, 123, 243, 0.18)' : 'rgba(0, 0, 0, 0.35)'
    ctx.fill()
    ctx.strokeStyle = active ? PURPLE : '#444'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.fillStyle = active ? '#fff' : '#bbb'
    ctx.fillText(chip.label, chip.x + 10 * scale, midY + 1)

    if (chip.skill === 'leap') {
      // kalan hak kadar dolu, kullanılanlar boş daire
      for (let i = 0; i < LEAPS_PER_TURN; i++) {
        const cx = chip.x + (84 + i * 18 - 2) * scale
        ctx.beginPath()
        ctx.arc(cx, midY, 5 * scale, 0, Math.PI * 2)
        if (i < leapsLeft) {
          ctx.fillStyle = PURPLE
          ctx.fill()
        } else {
          ctx.strokeStyle = '#888'
          ctx.lineWidth = 1.5
          ctx.stroke()
        }
      }
    }
  }
  ctx.restore()
}
