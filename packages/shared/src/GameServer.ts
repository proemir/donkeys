import { IDLE_KICK_SECONDS, MAYHEM_BOTS, MAYHEM_MAX_SPEED, TICK_RATE } from './constants.ts'
import type { PlayerId, ServerMessage } from './protocol.ts'
import type { ServerConnection, ServerTransport } from './transport.ts'
import { parseClientMessage } from './validate.ts'
import { World, type WorldOptions } from './world.ts'

/** Bir tick'te işlenebilecek en uzun süre: sunucu takılırsa fizik patlamasın. */
const MAX_DT = 0.1

/** Bir geri çağrıyı her `ms` milisaniyede çalıştırır, dönen fonksiyon durdurur. */
export type Scheduler = (callback: () => void, ms: number) => () => void

const defaultScheduler: Scheduler = (callback, ms) => {
  const timer = setInterval(callback, ms)
  return () => clearInterval(timer)
}

/** Oyuna katılmış bir bağlantının takibi. */
interface PlayerSession {
  /** Bu bağlantıdan son mesajın geldiği an (ms). */
  lastSeen: number
  /** Oyuncuyu düşürür: karakter silinir, istemciye 'kicked' gider. */
  kick: () => void
}

/**
 * Oyun sunucusu: dünyalar, oyuncu/izleyici takibi ve oyun döngüsü. Ağdan bağımsızdır:
 * bağlantılar `ServerTransport` üzerinden gelir (Node'da Socket.IO, tarayıcıda WebRTC).
 * Başka bir sunucuya/taşımaya geçmek için sadece yeni bir taşıma yazılır, burası değişmez.
 */
export class GameServer {
  // Ana dünya: oyuncular burada oynar.
  private world: World
  // Mayhem dünyası: 10 bot birbirine karşı oynar, bağlananlar izler. Kimse izlemiyorsa çalıştırılmaz.
  private mayhemWorld = new World({ bots: MAYHEM_BOTS, mayhem: true })
  /** Oyuna katılmış (join etmiş) bağlantılar: yayınlar sadece bunlara gider. */
  private players = new Map<ServerConnection, PlayerSession>()
  /** Mayhem'i izleyenler. */
  private watchers = new Set<ServerConnection>()
  private stopLoop: (() => void) | null = null

  /** Mayhem tick süreleri: her saniye ortalama ve en uzun süre izleyicilere (performans ölçümü) gider. */
  private mayhemStats = { total: 0, max: 0, count: 0, since: 0 }
  /** Mayhem oyun hızı (1…5): tek ortak dünya olduğundan tüm izleyiciler için geçerli. */
  private mayhemSpeed = 1
  private lastAvgMs = 0
  private lastMaxMs = 0

  private transport: ServerTransport
  private scheduler: Scheduler

  /**
   * `scheduler`: döngüyü ne sürer. Varsayılan setInterval. Tarayıcıda arka plandaki sekme
   * setInterval'ı yavaşlatır, host sekmesi için yavaşlamayan bir zamanlayıcı verilebilir.
   * `worldOptions`: ana dünyanın ayarları (ör. oda kuranın çizdiği harita).
   */
  constructor(transport: ServerTransport, scheduler: Scheduler = defaultScheduler, worldOptions: WorldOptions = {}) {
    this.world = new World(worldOptions)
    this.transport = transport
    this.scheduler = scheduler
    transport.onConnection((conn) => this.handleConnection(conn))
  }

  /** Oyun döngüsünü başlatır. */
  start() {
    if (this.stopLoop) return
    let last = performance.now()
    this.mayhemStats.since = last
    this.stopLoop = this.scheduler(() => {
      const now = performance.now()
      const dt = Math.min((now - last) / 1000, MAX_DT)
      last = now
      this.tick(dt)
    }, 1000 / TICK_RATE)
  }

  /** Döngüyü durdurur ve taşımayı kapatır. */
  stop() {
    this.stopLoop?.()
    this.stopLoop = null
    this.transport.close()
  }

  private handleConnection(conn: ServerConnection) {
    let playerId: PlayerId | null = null
    let spectating = false

    /** Sessiz kalan oyuncuyu ölmüş gibi oyundan çıkar. Bağlantı açık kalır: geri gelince yeniden katılabilir. */
    const kick = () => {
      if (!playerId) return
      this.world.handle(playerId, { type: 'leave' })
      this.players.delete(conn)
      playerId = null
      conn.send({ type: 'kicked', reason: 'idle' })
    }

    conn.onMessage((raw) => {
      const msg = parseClientMessage(raw)
      if (!msg) return // geçersiz mesaj: sessizce yok say
      const session = this.players.get(conn)
      if (session) session.lastSeen = performance.now()

      if (msg.type === 'spectate') {
        if (playerId || spectating) return
        const [joined] = this.mayhemWorld.handle(null, msg)
        if (joined?.type !== 'joined') return
        spectating = true
        this.watchers.add(conn)
        conn.send(joined)
        return
      }

      if (msg.type === 'speed') {
        if (!spectating) return // sadece mayhem izleyicileri hızı değiştirebilir
        this.mayhemSpeed = Math.max(1, Math.min(MAYHEM_MAX_SPEED, Math.round(msg.value)))
        this.sendMayhemStats() // yeni hız herkese hemen yansısın
        return
      }

      if (msg.type === 'join') {
        if (playerId) return // zaten oyunda
        const [joined] = this.world.handle(null, msg)
        if (joined?.type !== 'joined') return
        playerId = joined.playerId
        this.players.set(conn, { lastSeen: performance.now(), kick })
        conn.send(joined)
        return
      }

      if (!playerId) return // join etmeden başka mesaj olmaz
      for (const reply of this.world.handle(playerId, msg)) conn.send(reply)
      if (msg.type === 'leave') {
        this.players.delete(conn)
        playerId = null
      }
    })

    conn.onClose(() => {
      this.players.delete(conn)
      this.watchers.delete(conn)
      if (playerId) this.world.handle(playerId, { type: 'leave' })
      playerId = null
    })
  }

  private broadcast(targets: Iterable<ServerConnection>, msg: ServerMessage) {
    for (const conn of targets) conn.send(msg)
  }

  private sendMayhemStats() {
    const state = this.mayhemWorld.state()
    this.broadcast(this.watchers, {
      type: 'stats',
      speed: this.mayhemSpeed,
      tickAvgMs: this.lastAvgMs,
      tickMaxMs: this.lastMaxMs,
      players: state.players.length,
      projectiles: state.projectiles.length,
    })
  }

  /** IDLE_KICK_SECONDS boyunca hiç mesaj göndermeyen oyuncuları düşürür (sırası boşa beklenmesin). */
  private kickIdlePlayers() {
    const limit = performance.now() - IDLE_KICK_SECONDS * 1000
    for (const session of this.players.values()) {
      if (session.lastSeen < limit) session.kick() // Map'ten gezerken silmek güvenli
    }
  }

  /** Dünyaları ilerlet, olayları ve güncel durumu yayınla. */
  private tick(dt: number) {
    this.kickIdlePlayers()
    const events = this.world.tick(dt)
    for (const event of events) this.broadcast(this.players.keys(), event)
    this.broadcast(this.players.keys(), { type: 'state', state: this.world.state() })

    if (this.watchers.size === 0) return
    // hız N ise bu gerçek tick'te N simülasyon adımı çalışır (fizik adımı küçük kalır)
    const stats = this.mayhemStats
    const start = performance.now()
    const mayhemEvents: ServerMessage[] = []
    for (let step = 0; step < this.mayhemSpeed; step++) mayhemEvents.push(...this.mayhemWorld.tick(dt))
    const ms = performance.now() - start
    stats.total += ms
    stats.max = Math.max(stats.max, ms)
    stats.count++
    for (const event of mayhemEvents) this.broadcast(this.watchers, event)
    this.broadcast(this.watchers, { type: 'state', state: this.mayhemWorld.state() })
    if (performance.now() - stats.since >= 1000) {
      this.lastAvgMs = stats.total / Math.max(1, stats.count)
      this.lastMaxMs = stats.max
      this.sendMayhemStats()
      stats.total = 0
      stats.max = 0
      stats.count = 0
      stats.since = performance.now()
    }
  }
}
