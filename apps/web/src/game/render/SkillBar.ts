import { LEAPS_PER_TURN, WORLD_WIDTH } from '@donkeys/shared'

export type Skill = 'weapon' | 'leap' | 'dig' | 'beam' | 'cluster'

const CHIP_Y = 46
const CHIP_H = 26
const PURPLE = '#a77bf3'

/** Hangi skill şu an kullanılamıyor (karartılır). */
export interface SkillAvailability {
  weapon: boolean
  leap: boolean
  dig: boolean
  beam: boolean
  cluster: boolean
}

/**
 * Üst ortada skill çubuğu: [1 Silah] [2 Zıplama ● ●].
 * Seçili skill mor çerçeveli, kullanılamayanlar karartılır. Zıplama hakkı kalan
 * kadar dolu daire gösterir.
 */
export function drawSkillBar(
  ctx: CanvasRenderingContext2D,
  selected: Skill,
  available: SkillAvailability,
  leapsLeft: number,
  digsLeft: number,
  clustersLeft: number,
) {
  const chips: { skill: Skill; label: string; width: number }[] = [
    { skill: 'weapon', label: '1  Silah', width: 84 },
    { skill: 'leap', label: '2  Zıplama', width: 84 + LEAPS_PER_TURN * 18 },
    { skill: 'dig', label: `3  Kazma  ×${digsLeft}`, width: 112 },
    { skill: 'beam', label: '4  Kamehameha', width: 126 },
    { skill: 'cluster', label: `5  Parçalanan  ×${clustersLeft}`, width: 142 },
  ]
  const gap = 8
  const total = chips.reduce((sum, c) => sum + c.width, 0) + gap * (chips.length - 1)
  let x = (WORLD_WIDTH - total) / 2

  ctx.save()
  ctx.font = '13px system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  for (const chip of chips) {
    const usable = available[chip.skill]
    const active = chip.skill === selected // seçim kullanılamasa da görünür kalır, sadece karartılır

    ctx.globalAlpha = usable ? 1 : 0.3 // kullanılamayan skill karartılır
    ctx.beginPath()
    ctx.roundRect(x, CHIP_Y, chip.width, CHIP_H, 6)
    ctx.fillStyle = active ? 'rgba(167, 123, 243, 0.18)' : 'rgba(0, 0, 0, 0.35)'
    ctx.fill()
    ctx.strokeStyle = active ? PURPLE : '#444'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.fillStyle = active ? '#fff' : '#bbb'
    ctx.fillText(chip.label, x + 10, CHIP_Y + CHIP_H / 2 + 1)

    if (chip.skill === 'leap') {
      // kalan hak kadar dolu, kullanılanlar boş daire
      for (let i = 0; i < LEAPS_PER_TURN; i++) {
        const cx = x + 84 + i * 18 - 2
        ctx.beginPath()
        ctx.arc(cx, CHIP_Y + CHIP_H / 2, 5, 0, Math.PI * 2)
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
    x += chip.width + gap
  }
  ctx.restore()
}
