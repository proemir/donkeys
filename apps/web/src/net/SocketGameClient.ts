import { io, type Socket } from 'socket.io-client'
import type { ClientMessage, ServerMessage } from '@donkeys/shared'
import type { GameClient } from './GameClient.ts'

const CONNECT_TIMEOUT_MS = 5000

/** Gerçek sunucuya Socket.IO (WebSocket) ile bağlanır. Her iki yönde tek olay: 'msg'. */
export class SocketGameClient implements GameClient {
  private socket: Socket
  private messageHandlers = new Set<(msg: ServerMessage) => void>()
  private disconnectHandlers = new Set<() => void>()

  constructor(url: string) {
    this.socket = io(url, {
      autoConnect: false,
      transports: ['websocket'], // uzun-sorgulama (polling) yedeği olmadan, oyun için gecikme düşük
      reconnection: false, // koparsa menüye döner, otomatik yeniden bağlanmaz
    })
    this.socket.on('msg', (msg: ServerMessage) => {
      this.messageHandlers.forEach((h) => h(msg))
    })
    this.socket.on('disconnect', () => {
      this.disconnectHandlers.forEach((h) => h())
    })
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const fail = (err: Error) => {
        clearTimeout(timer)
        this.socket.close()
        reject(err)
      }
      const timer = setTimeout(() => fail(new Error('Bağlantı zaman aşımı')), CONNECT_TIMEOUT_MS)
      this.socket.once('connect', () => {
        clearTimeout(timer)
        resolve()
      })
      this.socket.once('connect_error', fail)
      this.socket.connect()
    })
  }

  send(msg: ClientMessage) {
    this.socket.emit('msg', msg)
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
    this.socket.close()
  }
}
