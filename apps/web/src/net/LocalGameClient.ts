import {
  TICK_RATE,
  World,
  type ClientMessage,
  type PlayerId,
  type ServerMessage,
} from '@donkeys/shared'
import type { GameClient } from './GameClient.ts'

/** Sunucu yokken: "sunucu" mantığı (World) tarayıcıda çalışır. */
export class LocalGameClient implements GameClient {
  private world = new World()
  private handlers = new Set<(msg: ServerMessage) => void>()
  private playerId: PlayerId | null = null
  private timer: ReturnType<typeof setInterval> | null = null

  async connect() {
    if (this.timer) return
    let last = performance.now()
    this.timer = setInterval(() => {
      const now = performance.now()
      const events = this.world.tick((now - last) / 1000)
      last = now
      if (!this.playerId) return
      for (const event of events) this.emit(event)
      this.emit({ type: 'state', state: this.world.state() })
    }, 1000 / TICK_RATE)
  }

  send(msg: ClientMessage) {
    const replies = this.world.handle(this.playerId, msg)
    if (msg.type === 'leave') this.playerId = null
    // Ağ gecikmesini taklit et: cevap hep asenkron gelsin.
    setTimeout(() => {
      for (const reply of replies) {
        if (reply.type === 'joined') this.playerId = reply.playerId
        this.emit(reply)
      }
    }, 0)
  }

  onMessage(handler: (msg: ServerMessage) => void) {
    this.handlers.add(handler)
    return () => this.handlers.delete(handler)
  }

  close() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.handlers.clear()
  }

  private emit(msg: ServerMessage) {
    this.handlers.forEach((h) => h(msg))
  }
}
