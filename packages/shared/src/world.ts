import { CRATER_RADIUS, PLAYER_RADIUS, WORLD_WIDTH } from './constants.ts'
import { Character } from './entities/Character.ts'
import type { Projectile } from './entities/Projectile.ts'
import type { ClientMessage, Crater, PlayerId, ServerMessage, WorldState } from './protocol.ts'
import { Terrain } from './terrain.ts'

/**
 * Oyunun koordinatörü: mesajları ilgili nesnelere dağıtır, her tick'te
 * karakterleri, mermileri ve zemini ilerletir. Kurallar entities/ ve
 * terrain.ts içinde. Şimdilik tarayıcıda (LocalGameClient), ileride gerçek
 * sunucuda aynen çalışacak.
 */
export class World {
  private characters = new Map<PlayerId, Character>()
  private projectiles: Projectile[] = []
  private readonly seed: number
  private terrain: Terrain
  private craters: Crater[] = []
  private nextId = 1
  private nextProjectileId = 1

  /** `seed`: haritanın şeklini belirler. Verilmezse her dünya rastgele bir harita alır. */
  constructor(seed = Math.floor(Math.random() * 2 ** 32)) {
    this.seed = seed
    this.terrain = new Terrain(seed)
  }

  state(): WorldState {
    return {
      players: [...this.characters.values()].map((c) => c.toState()),
      projectiles: this.projectiles.map((p) => p.toState()),
    }
  }

  /** `from`: mesajı gönderen oyuncu (bağlantıdan bilinir), join için null. */
  handle(from: PlayerId | null, msg: ClientMessage): ServerMessage[] {
    switch (msg.type) {
      case 'join': {
        const id = String(this.nextId++)
        const name = msg.name.trim().slice(0, 16)
        const x = WORLD_WIDTH / 2
        const y = this.terrain.surfaceY(x) - PLAYER_RADIUS - 1
        this.characters.set(id, new Character(id, name, x, y))
        return [
          {
            type: 'joined',
            playerId: id,
            state: this.state(),
            map: { seed: this.seed, craters: [...this.craters] },
          },
        ]
      }
      case 'input': {
        this.characterOf(from)?.setInput(msg.dx, msg.jump, msg.aim)
        return []
      }
      case 'leave': {
        if (from !== null) this.characters.delete(from)
        return []
      }
      case 'fire': {
        const character = this.characterOf(from)
        if (!character || !Number.isFinite(msg.aim)) return []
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

  /** Simülasyonu `dt` saniye ilerletir. Oluşan olayları (çukur vb.) döndürür. */
  tick(dt: number): ServerMessage[] {
    const events: ServerMessage[] = []

    for (const character of this.characters.values()) character.update(dt, this.terrain)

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
        events.push({ type: 'crater', ...crater })
      }
    }
    this.projectiles = flying

    return events
  }
}
