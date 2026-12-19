import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { GameServer } from '@donkeys/shared'
import { SocketServerTransport } from './SocketServerTransport.ts'

const PORT = Number(process.env.PORT ?? 3001)
// Geliştirmede her kaynağa açık. Yayında oyunun adresine kısıtla: CORS_ORIGIN=https://...
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*'

const httpServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'text/plain' }).end('ok')
  } else {
    res.writeHead(404).end()
  }
})

const io = new Server(httpServer, {
  cors: { origin: CORS_ORIGIN },
  maxHttpBufferSize: 10_000, // oyun mesajları küçük, büyük paketi reddet
})

// Oyun mantığı GameServer'da (shared). Burası sadece Socket.IO'yu ona bağlar.
new GameServer(new SocketServerTransport(io)).start()

httpServer.listen(PORT, () => {
  console.log(`donkeys server: http://localhost:${PORT} (CORS: ${CORS_ORIGIN})`)
})
