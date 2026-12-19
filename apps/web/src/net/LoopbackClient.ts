import type { ClientMessage, ServerConnection, ServerMessage } from '@donkeys/shared'
import type { GameClient } from './GameClient.ts'

/**
 * Host'un kendi oyuncusu: aynı sayfadaki GameServer'a ağ olmadan, bellekten bağlanır.
 * `accept`: bağlantının sunucu ucunu GameServer'a teslim eder.
 * `onClose`: istemci kapatılınca çağrılır (host için: sunucuyu ve odayı kapat).
 */
export class LoopbackClient implements GameClient {
  private messageHandlers = new Set<(msg: ServerMessage) => void>()
  private serverMessage: ((raw: unknown) => void) | null = null
  private serverClose: (() => void) | null = null
  private accept: (conn: ServerConnection) => void
  private onClose: () => void

  constructor(accept: (conn: ServerConnection) => void, onClose: () => void) {
    this.accept = accept
    this.onClose = onClose
  }

  async connect() {
    this.accept({
      // ağ gibi asenkron: cevap hiçbir zaman send()'in içinde senkron dönmesin
      send: (msg) => queueMicrotask(() => this.messageHandlers.forEach((h) => h(msg))),
      onMessage: (h) => (this.serverMessage = h),
      onClose: (h) => (this.serverClose = h),
      close: () => this.close(),
    })
  }

  send(msg: ClientMessage) {
    this.serverMessage?.(msg)
  }

  onMessage(handler: (msg: ServerMessage) => void) {
    this.messageHandlers.add(handler)
    return () => this.messageHandlers.delete(handler)
  }

  /** Yerel bağlantı kopmaz (host kapanırsa zaten sayfa/oturum biter). */
  onDisconnect() {
    return () => {}
  }

  close() {
    if (!this.serverClose) return
    this.messageHandlers.clear()
    const closed = this.serverClose
    this.serverClose = null
    closed()
    this.onClose()
  }
}
