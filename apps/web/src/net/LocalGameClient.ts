import { World, type ClientMessage, type ServerMessage } from '@donkeys/shared'
import type { GameClient } from './GameClient.ts'

/** Sunucu yokken: "sunucu" mantığı (World) tarayıcıda çalışır. */
export class LocalGameClient implements GameClient {
  private world = new World()
  private handlers = new Set<(msg: ServerMessage) => void>()

  async connect() {}

  send(msg: ClientMessage) {
    const replies = this.world.handle(msg)
    // Ağ gecikmesini taklit et: cevap hep asenkron gelsin.
    setTimeout(() => {
      for (const reply of replies) this.handlers.forEach((h) => h(reply))
    }, 0)
  }

  onMessage(handler: (msg: ServerMessage) => void) {
    this.handlers.add(handler)
    return () => this.handlers.delete(handler)
  }

  close() {
    this.handlers.clear()
  }
}
