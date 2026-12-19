import {
  BLAST_MAX_DAMAGE,
  BLAST_RADIUS,
  CRATER_RADIUS,
  PLAYER_RADIUS,
  ROUND_RESTART_DELAY,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants.ts'
import { Character } from './entities/Character.ts'
import type { Projectile } from './entities/Projectile.ts'
import type {
  ClientMessage,
  Crater,
  MapInfo,
  PlayerId,
  ServerMessage,
  WorldState,
} from './protocol.ts'
import { Terrain } from './terrain.ts'

const randomSeed = () => Math.floor(Math.random() * 2 ** 32)

/**
 * Oyunun koordinatörü: mesajları ilgili nesnelere dağıtır, her tick'te
 * karakterleri, mermileri ve zemini ilerletir, tur kurallarını işletir.
 * Kurallar entities/ ve terrain.ts içinde. Şimdilik tarayıcıda
 * (LocalGameClient), ileride gerçek sunucuda aynen çalışacak.
 *
 * Kurallar: mermi patlayınca yarıçap içindekiler hasar alır; canı biten ya da
 * ekranın altına düşen ölür; hayatta kimse kalmazsa kısa bir beklemeden sonra
 * yeni harita ve dolu canlarla yeni tur başlar.
 */
export class World {
  private characters = new Map<PlayerId, Character>()
  private projectiles: Projectile[] = []
  private seed: number
  private terrain: Terrain
  private craters: Crater[] = []
  private nextId = 1
  private nextProjectileId = 1
  /** Hayatta kimse yokken geçen süre (saniye). */
  private roundOverTime = 0

  /** `seed`: haritanın şeklini belirler. Verilmezse her dünya rastgele bir harita alır. */
  constructor(seed = randomSeed()) {
    this.seed = seed
    this.terrain = new Terrain(seed)
  }

  state(): WorldState {
    return {
      players: [...this.characters.values()].map((c) => c.toState()),
      projectiles: this.projectiles.map((p) => p.toState()),
    }
  }

  private mapInfo(): MapInfo {
    return { seed: this.seed, craters: [...this.craters] }
  }

  /** `from`: mesajı gönderen oyuncu (bağlantıdan bilinir), join için null. */
  handle(from: PlayerId | null, msg: ClientMessage): ServerMessage[] {
    switch (msg.type) {
      case 'join': {
        const id = String(this.nextId++)
        const name = msg.name.trim().slice(0, 16)
        const spawn = this.spawnPoint()
        this.characters.set(id, new Character(id, name, spawn.x, spawn.y))
        return [{ type: 'joined', playerId: id, state: this.state(), map: this.mapInfo() }]
      }
      case 'input': {
        const character = this.characterOf(from)
        if (character?.alive) character.setInput(msg.dx, msg.jump, msg.aim)
        return []
      }
      case 'leave': {
        if (from !== null) this.characters.delete(from)
        return []
      }
      case 'fire': {
        const character = this.characterOf(from)
        if (!character?.alive || !Number.isFinite(msg.aim)) return []
        this.projectiles.push(
          character.shoot(msg.aim, msg.power, `b${this.nextProjectileId++}`),
        )
        return []
      }
    }
  }

  private characterOf(id: PlayerId | null): Character | undefined {
    return id === null ? undefined : this.characters.get(id)
  }

  /** Simülasyonu `dt` saniye ilerletir. Oluşan olayları (çukur, yeni tur vb.) döndürür. */
  tick(dt: number): ServerMessage[] {
    const events: ServerMessage[] = []

    for (const character of this.characters.values()) {
      if (!character.alive) continue
      character.update(dt, this.terrain)
      // zemin oyulup ekranın altına tamamen düştüyse ölür
      if (character.y - PLAYER_RADIUS > WORLD_HEIGHT) character.kill()
    }

    const flying: Projectile[] = []
    for (const projectile of this.projectiles) {
      const status = projectile.step(dt, this.terrain)
      if (status === 'flying') {
        flying.push(projectile)
      } else if (status === 'hit') {
        const crater = {
          x: Math.round(projectile.x),
          y: Math.round(projectile.y),
          r: CRATER_RADIUS,
        }
        this.terrain.carve(crater.x, crater.y, crater.r)
        this.craters.push(crater)
        this.applyBlast(crater.x, crater.y)
        events.push({ type: 'crater', ...crater })
      }
    }
    this.projectiles = flying

    // hayatta kimse kalmadıysa kısa bir beklemeden sonra yeni tur
    const someoneAlive = [...this.characters.values()].some((c) => c.alive)
    if (this.characters.size > 0 && !someoneAlive) {
      this.roundOverTime += dt
      if (this.roundOverTime >= ROUND_RESTART_DELAY) events.push(this.startNewRound())
    } else {
      this.roundOverTime = 0
    }

    return events
  }

  /** Patlama merkezine yakın oyunculara hasar verir (kenara doğru azalan). */
  private applyBlast(x: number, y: number) {
    const reach = BLAST_RADIUS + PLAYER_RADIUS
    for (const c of this.characters.values()) {
      if (!c.alive) continue
      const distance = Math.hypot(c.x - x, c.y - y)
      if (distance > reach) continue
      c.damage(Math.max(1, Math.round(BLAST_MAX_DAMAGE * (1 - distance / reach))))
    }
  }

  /** Yeni harita kurar, mermileri temizler, herkesi canı dolu olarak yeniden doğurur. */
  private startNewRound(): ServerMessage {
    this.seed = randomSeed()
    this.terrain = new Terrain(this.seed)
    this.craters = []
    this.projectiles = []
    this.roundOverTime = 0
    for (const c of this.characters.values()) {
      const spawn = this.spawnPoint()
      c.respawn(spawn.x, spawn.y)
    }
    return { type: 'round', state: this.state(), map: this.mapInfo() }
  }

  /** Rastgele, yerde duran bir doğma noktası. Çevresindeki en yüksek zeminin üstüne yerleşir. */
  private spawnPoint(): { x: number; y: number } {
    const margin = PLAYER_RADIUS + 20
    for (let attempt = 0; attempt < 30; attempt++) {
      const x = margin + Math.random() * (WORLD_WIDTH - 2 * margin)
      let top = WORLD_HEIGHT
      for (let dx = -PLAYER_RADIUS; dx <= PLAYER_RADIUS; dx += 2) {
        top = Math.min(top, this.terrain.surfaceY(x + dx))
      }
      if (top < WORLD_HEIGHT - 40) return { x, y: top - PLAYER_RADIUS - 1 }
    }
    return { x: WORLD_WIDTH / 2, y: PLAYER_RADIUS + 1 } // zemin yoksa yukarıdan düşsün
  }
}
