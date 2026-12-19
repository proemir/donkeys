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
  // Tek başına: sıra tabanlı oyunda rakip olarak bir bot
  private world = new World({ bots: 1 })
  private handlers = new Set<(msg: ServerMessage) => void>()
  private playerId: PlayerId | null = null
  private timer: ReturnType<typeof setInterval> | null = null

  async connect() {
    if (this.timer) return
    let last = performance.now()
    this.timer = setInterval(() => {
      const now = performance.now()
      // sekme arka plandayken zamanlayıcı yavaşlar: büyük adımlar fiziği bozmasın
      const events = this.world.tick(Math.min((now - last) / 1000, 0.1))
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

  /** Yerel istemci kopmaz. */
  onDisconnect() {
    return () => {}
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
