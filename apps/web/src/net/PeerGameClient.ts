import { Peer, type DataConnection } from 'peerjs'
import type { ClientMessage, ServerMessage } from '@donkeys/shared'
import type { GameClient } from './GameClient.ts'
import { peerIdFromCode } from './roomCode.ts'

const CONNECT_TIMEOUT_MS = 12000

/** Odaya WebRTC ile, host'un tarayıcısına doğrudan bağlanır (PeerJS sadece eşleştirir). */
export class PeerGameClient implements GameClient {
  private peer: Peer | null = null
  private conn: DataConnection | null = null
  private messageHandlers = new Set<(msg: ServerMessage) => void>()
  private disconnectHandlers = new Set<() => void>()
  private code: string

  constructor(code: string) {
    this.code = code
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const peer = new Peer()
      this.peer = peer
      const fail = (message: string) => {
        clearTimeout(timer)
        this.close()
        reject(new Error(message))
      }
      const timer = setTimeout(() => fail('Bağlantı zaman aşımı'), CONNECT_TIMEOUT_MS)

      peer.on('error', (err) => fail(err.type === 'peer-unavailable' ? 'Oda bulunamadı' : err.message))
      peer.on('open', () => {
        // json: ikili serileştirme yerine düz JSON, host tarafı da aynısını okur
        const conn = peer.connect(peerIdFromCode(this.code), { serialization: 'json' })
        this.conn = conn
        conn.on('open', () => {
          clearTimeout(timer)
          resolve()
        })
        conn.on('data', (data) => this.messageHandlers.forEach((h) => h(data as ServerMessage)))
        conn.on('close', () => this.disconnectHandlers.forEach((h) => h()))
      })
    })
  }

  send(msg: ClientMessage) {
    if (this.conn?.open) this.conn.send(msg)
  }

  onMessage(handler: (msg: ServerMessage) => void) {
    this.messageHandlers.add(handler)
    return () => this.messageHandlers.delete(handler)
  }

  onDisconnect(handler: () => void) {
    this.disconnectHandlers.add(handler)
    return () => this.disconnectHandlers.delete(handler)
  }

  close() {
    this.messageHandlers.clear()
    this.disconnectHandlers.clear() // kendi isteğimizle kapatınca "koptu" sayılmasın
    this.peer?.destroy()
    this.peer = null
    this.conn = null
  }
}
