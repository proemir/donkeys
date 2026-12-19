import type { ServerMessage } from './protocol.ts'

/**
 * Sunucu tarafında tek bir istemciyle bağlantı. Socket.IO soketi, WebRTC kanalı ya da
 * aynı sayfadaki yerel oyuncu: GameServer hangisi olduğunu bilmez, sadece bu arayüzü kullanır.
 */
export interface ServerConnection {
  send(msg: ServerMessage): void
  /** İstemciden gelen ham (doğrulanmamış) mesaj. Doğrulamayı GameServer yapar. */
  onMessage(handler: (raw: unknown) => void): void
  /** Bağlantı koptuğunda ya da kapatıldığında bir kez çağrılır. */
  onClose(handler: () => void): void
  close(): void
}

/** Yeni bağlantıları GameServer'a ileten kaynak (Socket.IO sunucusu, WebRTC host'u...). */
export interface ServerTransport {
  onConnection(handler: (conn: ServerConnection) => void): void
  close(): void
}

/**
 * Bağlantıları elle teslim alan taşıma: kaynak (ör. PeerJS) hazır olunca `accept(conn)` çağırır.
 * Kendi bağlantı olayı olmayan taşıyıcılar ve yerel oyuncu için kullanılır.
 */
export class ManualServerTransport implements ServerTransport {
  private handler: ((conn: ServerConnection) => void) | null = null
  private onCloseHandlers: (() => void)[] = []

  onConnection(handler: (conn: ServerConnection) => void) {
    this.handler = handler
  }

  accept(conn: ServerConnection) {
    this.handler?.(conn)
  }

  /** Taşıma kapanınca (ör. host sayfadan ayrılınca) yapılacak temizlik. */
  onTransportClose(handler: () => void) {
    this.onCloseHandlers.push(handler)
  }

  close() {
    for (const h of this.onCloseHandlers) h()
    this.onCloseHandlers = []
  }
}
