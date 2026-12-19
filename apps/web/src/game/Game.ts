import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  chargeRatio,
  type Crater,
  type PlayerId,
  type WorldState,
} from '@donkeys/shared'
import type { GameClient } from '../net/GameClient.ts'
import { InputController } from './InputController.ts'
import { View } from './View.ts'
import { CharacterRenderer } from './render/CharacterRenderer.ts'
import { ChargeBar } from './render/ChargeBar.ts'
import { ProjectileRenderer } from './render/ProjectileRenderer.ts'
import { TerrainRenderer } from './render/TerrainRenderer.ts'

/**
 * Oyun döngüsü: sunucudan gelen durumu çizer, girdiyi sunucuya gönderir.
 * Parçalar: View (ölçek), InputController (girdi), *Renderer (çizim).
 */
export class Game {
  private state: WorldState
  private readonly ctx: CanvasRenderingContext2D
  private readonly view: View
  private readonly input: InputController
  private readonly terrain: TerrainRenderer
  private readonly characters = new CharacterRenderer()
  private readonly projectiles = new ProjectileRenderer()
  private readonly chargeBar = new ChargeBar()
  private raf = 0
  private offMessage: (() => void) | null = null

  private readonly client: GameClient
  private readonly playerId: PlayerId

  constructor(
    canvas: HTMLCanvasElement,
    client: GameClient,
    playerId: PlayerId,
    initialState: WorldState,
    initialCraters: Crater[],
  ) {
    this.client = client
    this.playerId = playerId
    this.state = initialState
    this.ctx = canvas.getContext('2d')!
    this.view = new View(canvas)
    this.input = new InputController(canvas, this.view, (charge) =>
      client.send({ type: 'fire', aim: this.aim(), charge }),
    )
    this.terrain = new TerrainRenderer(initialCraters)
  }

  start() {
    this.input.attach()
    this.offMessage = this.client.onMessage((msg) => {
      if (msg.type === 'state') this.state = msg.state
      if (msg.type === 'crater') this.terrain.applyCrater(msg)
    })
    this.raf = requestAnimationFrame(this.frame)
  }

  stop() {
    cancelAnimationFrame(this.raf)
    this.offMessage?.()
    this.input.detach()
  }

  private me() {
    return this.state.players.find((p) => p.id === this.playerId)
  }

  /** Mouse'a doğru nişan açısı. */
  private aim(): number {
    const me = this.me()
    return me ? Math.atan2(this.input.mouse.y - me.y, this.input.mouse.x - me.x) : 0
  }

  private frame = () => {
    this.view.update()

    if (this.me()) {
      this.client.send({
        type: 'input',
        dx: this.input.moveX,
        jump: this.input.jump,
        aim: this.aim(),
      })
    }

    this.draw()
    this.raf = requestAnimationFrame(this.frame)
  }

  private draw() {
    const ctx = this.ctx
    this.view.begin(ctx)

    ctx.fillStyle = '#181818'
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
    this.terrain.draw(ctx)
    ctx.strokeStyle = '#333'
    ctx.lineWidth = 2
    ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)

    this.projectiles.draw(ctx, this.state.projectiles)

    const charge = this.input.chargeSeconds
    for (const p of this.state.players) {
      this.characters.draw(ctx, p)
      // şarj göstergesi sadece kendi karakterinde
      if (p.id === this.playerId && charge !== null) this.chargeBar.draw(ctx, p, chargeRatio(charge))
    }
  }
}
