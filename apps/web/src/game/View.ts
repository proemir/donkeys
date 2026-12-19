import { WORLD_HEIGHT, WORLD_WIDTH } from '@donkeys/shared'

/**
 * Sabit boyutlu dünyayı (1280x720) pencereye sığdırır: ölçek, ortalama ve
 * ekran <-> dünya koordinat dönüşümü burada.
 */
export class View {
  scale = 1
  offsetX = 0
  offsetY = 0
  private cssWidth = 0
  private cssHeight = 0
  private dpr = 1
  private readonly canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
  }

  /** Her karenin başında: canvas çözünürlüğünü ve ölçeği pencereye uydurur. */
  update() {
    const canvas = this.canvas
    this.dpr = window.devicePixelRatio || 1
    this.cssWidth = canvas.clientWidth
    this.cssHeight = canvas.clientHeight
    const w = Math.round(this.cssWidth * this.dpr)
    const h = Math.round(this.cssHeight * this.dpr)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    this.scale = Math.min(this.cssWidth / WORLD_WIDTH, this.cssHeight / WORLD_HEIGHT)
    this.offsetX = (this.cssWidth - WORLD_WIDTH * this.scale) / 2
    this.offsetY = (this.cssHeight - WORLD_HEIGHT * this.scale) / 2
  }

  /** Ekranı temizler ve çizimi dünya koordinatlarına çevirir. */
  begin(ctx: CanvasRenderingContext2D) {
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.fillStyle = '#0b0b0b'
    ctx.fillRect(0, 0, this.cssWidth, this.cssHeight)
    ctx.translate(this.offsetX, this.offsetY)
    ctx.scale(this.scale, this.scale)
  }

  toWorld(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect()
    return {
      x: (clientX - rect.left - this.offsetX) / this.scale,
      y: (clientY - rect.top - this.offsetY) / this.scale,
    }
  }
}
