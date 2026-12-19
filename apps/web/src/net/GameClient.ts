import type { ClientMessage, ServerMessage } from '@donkeys/shared'

/**
 * Oyunun sunucuyla konuştuğu tek arayüz.
 * Şimdi: LocalGameClient (tarayıcıda). Sonra: WebSocketGameClient.
 */
export interface GameClient {
  connect(): Promise<void>
  send(msg: ClientMessage): void
  /** Dönen fonksiyon dinlemeyi bırakır. */
  onMessage(handler: (msg: ServerMessage) => void): () => void
  close(): void
}
