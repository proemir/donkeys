import { WORLD_HEIGHT, WORLD_WIDTH } from '@donkeys/shared'
import type { ShotMode } from './ShotMode.ts'
import type { View } from './View.ts'

const LEFT = ['KeyA', 'ArrowLeft']
const RIGHT = ['KeyD', 'ArrowRight']
const JUMP = ['KeyW', 'ArrowUp', 'Space']

/** Ekrandaki dokunmatik tuşların karşılığı (mobil). */
export type VirtualKey = 'left' | 'right' | 'jump'

/**
 * Klavye, mouse ve dokunmatik: hareket yönü, zıplama, nişan noktası ve atış şarjı.
 * Dokunmatikte parmağın değdiği nokta nişan noktasıdır; yön tuşları `setVirtual` ile gelir.
 */
export class InputController {
  /** Mouse'un dünya koordinatındaki konumu. */
  readonly mouse = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 }

  /** Bir tuşa ilk basıldığında çağrılır (basılı tutarken tekrar etmez). Skill seçimi için. */
  onKeyPress: ((code: string) => void) | null = null

  /**
   * Tık/dokunuş bir arayüz öğesine (skill çubuğu) denk geldiyse true döndürür: o zaman atış yapılmaz.
   * Parametre dünya koordinatı.
   */
  onTap: ((x: number, y: number) => boolean) | null = null

  /** Sol tık / parmak şu an basılı mı (kazma gibi basılı tutarak kullanılan skiller için). */
  pointerHeld = false

  private keys = new Set<string>()
  private virtual = new Set<VirtualKey>()
  /** Nişan ve atış için takip edilen mouse ya da parmak (pointerId); basılı değilse null. */
  private aimPointer: number | null = null
  /** Dokunmatikte mesafe modu: parmak kalkınca atar (sürüklerken eğri görünür). */
  private fireOnRelease = false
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
    const right = this.virtual.has('right') || RIGHT.some((k) => this.keys.has(k))
    const left = this.virtual.has('left') || LEFT.some((k) => this.keys.has(k))
    return (right ? 1 : 0) - (left ? 1 : 0)
  }

  get jump(): boolean {
    return this.virtual.has('jump') || JUMP.some((k) => this.keys.has(k))
  }

  /** Dokunmatik yön/zıplama tuşu basıldı ya da bırakıldı. */
  setVirtual(key: VirtualKey, down: boolean) {
    if (down) this.virtual.add(key)
    else this.virtual.delete(key)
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
    window.addEventListener('pointercancel', this.onPointerCancel)
    this.canvas.addEventListener('pointermove', this.onPointerMove)
    this.canvas.addEventListener('pointerdown', this.onPointerDown)
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    window.removeEventListener('pointerup', this.onPointerUp)
    window.removeEventListener('pointercancel', this.onPointerCancel)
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
    this.virtual.clear()
    this.resetPointer() // pencere odağı kaybolursa atış iptal
  }

  private resetPointer() {
    this.aimPointer = null
    this.chargeStart = null
    this.fireOnRelease = false
    this.pointerHeld = false
  }

  private onPointerDown = (e: PointerEvent) => {
    // ikinci parmak (ya da sağ tık) nişanı bozmasın
    if (e.button !== 0 || this.aimPointer !== null) return
    this.updateAim(e) // dokunmatikte önceden pointermove gelmez
    if (this.onTap?.(this.mouse.x, this.mouse.y)) return
    this.aimPointer = e.pointerId
    this.pointerHeld = true
    if (this.mode === 'charge') this.chargeStart = performance.now()
    else if (e.pointerType === 'touch') this.fireOnRelease = true
    else this.onFire(0)
  }

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== this.aimPointer) return
    const fireOnRelease = this.fireOnRelease
    const start = this.chargeStart
    this.resetPointer()
    if (fireOnRelease) this.onFire(0)
    else if (start !== null) this.onFire((performance.now() - start) / 1000)
  }

  /** Tarayıcı dokunuşu iptal etti (ör. sistem hareketi): atmadan bırak. */
  private onPointerCancel = (e: PointerEvent) => {
    if (e.pointerId === this.aimPointer) this.resetPointer()
  }

  private onPointerMove = (e: PointerEvent) => {
    // mouse her zaman nişan alır; dokunmatikte sadece nişan parmağı
    if (e.pointerType === 'mouse' || e.pointerId === this.aimPointer) this.updateAim(e)
  }

  private updateAim(e: PointerEvent) {
    const p = this.view.toWorld(e.clientX, e.clientY)
    this.mouse.x = p.x
    this.mouse.y = p.y
  }
}
