import { createServer } from 'node:http'
import { Server } from 'socket.io'
import {
  TICK_RATE,
  World,
  parseClientMessage,
  type PlayerId,
  type ServerMessage,
} from '@donkeys/shared'

const PORT = Number(process.env.PORT ?? 3001)
// Geliştirmede her kaynağa açık. Yayında oyunun adresine kısıtla: CORS_ORIGIN=https://...
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*'
/** Bir tick'te işlenebilecek en uzun süre: sunucu takılırsa fizik patlamasın. */
const MAX_DT = 0.1

// Şimdilik tek dünya, herkes aynı oyunda.
const world = new World()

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

/** Oyuna katılmış (join etmiş) soketlerin odası: yayınlar sadece bunlara gider. */
const PLAYERS_ROOM = 'players'
const send = (target: { emit: (event: string, msg: ServerMessage) => unknown }, msg: ServerMessage) =>
  target.emit('msg', msg)

io.on('connection', (socket) => {
  let playerId: PlayerId | null = null

  socket.on('msg', (raw: unknown) => {
    const msg = parseClientMessage(raw)
    if (!msg) return // geçersiz mesaj: sessizce yok say

    if (msg.type === 'join') {
      if (playerId) return // zaten oyunda
      const [joined] = world.handle(null, msg)
      if (joined?.type !== 'joined') return
      playerId = joined.playerId
      void socket.join(PLAYERS_ROOM)
      send(socket, joined)
      return
    }

    if (!playerId) return // join etmeden başka mesaj olmaz
    for (const reply of world.handle(playerId, msg)) send(socket, reply)
    if (msg.type === 'leave') {
      void socket.leave(PLAYERS_ROOM)
      playerId = null
    }
  })

  socket.on('disconnect', () => {
    if (playerId) world.handle(playerId, { type: 'leave' })
  })
})

// Oyun döngüsü: dünyayı ilerlet, olayları ve güncel durumu herkese yayınla.
let last = performance.now()
setInterval(() => {
  const now = performance.now()
  const dt = Math.min((now - last) / 1000, MAX_DT)
  last = now
  const events = world.tick(dt)
  const room = io.to(PLAYERS_ROOM)
  for (const event of events) send(room, event)
  send(room, { type: 'state', state: world.state() })
}, 1000 / TICK_RATE)

httpServer.listen(PORT, () => {
  console.log(`donkeys server: http://localhost:${PORT} (CORS: ${CORS_ORIGIN})`)
})
