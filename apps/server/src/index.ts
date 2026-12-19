import { createServer } from 'node:http'
import { Server } from 'socket.io'
import {
  MAYHEM_BOTS,
  MAYHEM_MAX_SPEED,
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

// Ana dünya: oyuncular burada oynar.
const world = new World()
// Mayhem dünyası: 10 bot birbirine karşı oynar, bağlananlar izler. Kimse izlemiyorsa çalıştırılmaz.
const mayhemWorld = new World({ bots: MAYHEM_BOTS, mayhem: true })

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
/** Mayhem'i izleyen soketlerin odası. */
const MAYHEM_ROOM = 'mayhem'
const send = (target: { emit: (event: string, msg: ServerMessage) => unknown }, msg: ServerMessage) =>
  target.emit('msg', msg)

io.on('connection', (socket) => {
  let playerId: PlayerId | null = null
  let spectating = false

  socket.on('msg', (raw: unknown) => {
    const msg = parseClientMessage(raw)
    if (!msg) return // geçersiz mesaj: sessizce yok say

    if (msg.type === 'spectate') {
      if (playerId || spectating) return
      const [joined] = mayhemWorld.handle(null, msg)
      if (joined?.type !== 'joined') return
      spectating = true
      void socket.join(MAYHEM_ROOM)
      send(socket, joined)
      return
    }

    if (msg.type === 'speed') {
      if (!spectating) return // sadece mayhem izleyicileri hızı değiştirebilir
      mayhemSpeed = Math.max(1, Math.min(MAYHEM_MAX_SPEED, Math.round(msg.value)))
      sendMayhemStats() // yeni hız herkese hemen yansısın
      return
    }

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

const roomSize = (name: string) => io.sockets.adapter.rooms.get(name)?.size ?? 0

/** Mayhem tick süreleri: her saniye ortalama ve en uzun süre izleyicilere (performans ölçümü) gider. */
const mayhemStats = { total: 0, max: 0, count: 0, since: performance.now() }
/** Mayhem oyun hızı (1…5): tek ortak dünya olduğundan tüm izleyiciler için geçerli. */
let mayhemSpeed = 1
let lastAvgMs = 0
let lastMaxMs = 0

function sendMayhemStats() {
  const state = mayhemWorld.state()
  send(io.to(MAYHEM_ROOM), {
    type: 'stats',
    speed: mayhemSpeed,
    tickAvgMs: lastAvgMs,
    tickMaxMs: lastMaxMs,
    players: state.players.length,
    projectiles: state.projectiles.length,
  })
}

// Oyun döngüsü: dünyaları ilerlet, olayları ve güncel durumu odalarına yayınla.
let last = performance.now()
setInterval(() => {
  const now = performance.now()
  const dt = Math.min((now - last) / 1000, MAX_DT)
  last = now
  const events = world.tick(dt)
  const room = io.to(PLAYERS_ROOM)
  for (const event of events) send(room, event)
  send(room, { type: 'state', state: world.state() })

  if (roomSize(MAYHEM_ROOM) > 0) {
    // hız N ise bu gerçek tick'te N simülasyon adımı çalışır (fizik adımı küçük kalır)
    const start = performance.now()
    const mayhemEvents: ServerMessage[] = []
    for (let step = 0; step < mayhemSpeed; step++) mayhemEvents.push(...mayhemWorld.tick(dt))
    const ms = performance.now() - start
    mayhemStats.total += ms
    mayhemStats.max = Math.max(mayhemStats.max, ms)
    mayhemStats.count++
    const watchers = io.to(MAYHEM_ROOM)
    for (const event of mayhemEvents) send(watchers, event)
    send(watchers, { type: 'state', state: mayhemWorld.state() })
    if (performance.now() - mayhemStats.since >= 1000) {
      lastAvgMs = mayhemStats.total / Math.max(1, mayhemStats.count)
      lastMaxMs = mayhemStats.max
      sendMayhemStats()
      mayhemStats.total = 0
      mayhemStats.max = 0
      mayhemStats.count = 0
      mayhemStats.since = performance.now()
    }
  }
}, 1000 / TICK_RATE)

httpServer.listen(PORT, () => {
  console.log(`donkeys server: http://localhost:${PORT} (CORS: ${CORS_ORIGIN})`)
})
