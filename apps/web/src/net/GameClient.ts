import type { ClientMessage, ServerMessage } from '@donkeys/shared'

/**
 * Oyunun sunucuyla konuştuğu tek arayüz.
 * LocalGameClient: tarayıcıda tek başına. SocketGameClient: gerçek sunucuya.
 */
export interface GameClient {
  /** Bağlantıyı kurar. Kurulamazsa reddeder. */
  connect(): Promise<void>
  send(msg: ClientMessage): void
  /** Dönen fonksiyon dinlemeyi bırakır. */
  onMessage(handler: (msg: ServerMessage) => void): () => void
  /** Bağlantı beklenmedik şekilde koparsa çağrılır (close() ile kapatınca değil). */
  onDisconnect(handler: () => void): () => void
  close(): void
}
