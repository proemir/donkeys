import type { Server } from 'socket.io'
import type { ServerConnection, ServerMessage, ServerTransport } from '@donkeys/shared'

/** Socket.IO sunucusunu GameServer'ın beklediği taşıma arayüzüne çevirir. Her iki yönde tek olay: 'msg'. */
export class SocketServerTransport implements ServerTransport {
  private io: Server

  constructor(io: Server) {
    this.io = io
  }

  onConnection(handler: (conn: ServerConnection) => void) {
    this.io.on('connection', (socket) => {
      handler({
        send: (msg: ServerMessage) => void socket.emit('msg', msg),
        onMessage: (h) => void socket.on('msg', h),
        onClose: (h) => void socket.on('disconnect', h),
        close: () => void socket.disconnect(true),
      })
    })
  }

  close() {
    void this.io.close()
  }
}
