import { WORLD_HEIGHT, WORLD_WIDTH } from '@donkeys/shared'
import type { ShotMode } from './ShotMode.ts'
import type { View } from './View.ts'

const LEFT = ['KeyA', 'ArrowLeft']
const RIGHT = ['KeyD', 'ArrowRight']
const JUMP = ['KeyW', 'ArrowUp', 'Space']

/** Klavye ve mouse: hareket yönü, zıplama, mouse konumu ve atış şarjı. */
export class InputController {
  /** Mouse'un dünya koordinatındaki konumu. */
  readonly mouse = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 }

  /** Bir tuşa ilk basıldığında çağrılır (basılı tutarken tekrar etmez). Skill seçimi için. */
  onKeyPress: ((code: string) => void) | null = null

  /** Sol tık şu an basılı mı (kazma gibi basılı tutarak kullanılan skiller için). */
  pointerHeld = false

  private keys = new Set<string>()
  /** Sol tık basılı tutulmaya başlandığı an (ms), basılı değilse null. */
  private chargeStart: number | null = null

  private readonly canvas: HTMLCanvasElement
  private readonly view: View
  private readonly mode: ShotMode
  private readonly onFire: (heldSeconds: number) => void

  /**
   * `onFire`: atış anında çağrılır, parametre sol tıkın kaç saniye basılı tutulduğu.
   * charge modunda tık bırakılınca, distance modunda tık anında (0 saniye) tetiklenir.
   */
  constructor(
    canvas: HTMLCanvasElement,
    view: View,
    mode: ShotMode,
    onFire: (heldSeconds: number) => void,
  ) {
    this.canvas = canvas
    this.view = view
    this.mode = mode
    this.onFire = onFire
  }

  /** -1 (sol), 0, 1 (sağ) */
  get moveX(): number {
    return (RIGHT.some((k) => this.keys.has(k)) ? 1 : 0) - (LEFT.some((k) => this.keys.has(k)) ? 1 : 0)
  }

  get jump(): boolean {
    return JUMP.some((k) => this.keys.has(k))
  }

  /** Şarj modunda tık basılıysa kaç saniyedir basılı, değilse null. */
  get chargeSeconds(): number | null {
    return this.chargeStart === null ? null : (performance.now() - this.chargeStart) / 1000
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
    window.addEventListener('pointerup', this.onPointerUp)
    this.canvas.addEventListener('pointermove', this.onPointerMove)
    this.canvas.addEventListener('pointerdown', this.onPointerDown)
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    window.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!e.repeat) this.onKeyPress?.(e.code)
    this.keys.add(e.code)
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
  }

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
  }

  private onBlur = () => {
    this.keys.clear()
    this.chargeStart = null // pencere odağı kaybolursa atış iptal
    this.pointerHeld = false
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    this.pointerHeld = true
    if (this.mode === 'distance') this.onFire(0)
    else this.chargeStart = performance.now()
  }

  private onPointerUp = (e: PointerEvent) => {
    if (e.button === 0) this.pointerHeld = false
    if (e.button !== 0 || this.chargeStart === null) return
    const held = (performance.now() - this.chargeStart) / 1000
    this.chargeStart = null
    this.onFire(held)
  }

  private onPointerMove = (e: PointerEvent) => {
    const p = this.view.toWorld(e.clientX, e.clientY)
    this.mouse.x = p.x
    this.mouse.y = p.y
  }
}
