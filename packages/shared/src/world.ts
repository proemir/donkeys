import { BotBrain } from './bot.ts'
import {
  BEAM_DAMAGE,
  BEAM_HALF_WIDTH,
  BEAM_LENGTH,
  BLAST_KNOCKBACK,
  BLAST_MAX_DAMAGE,
  CHARACTER_FRICTION,
  CHARACTER_RESTITUTION,
  BLAST_RADIUS,
  CLUSTER_DROP_SPEED,
  CLUSTER_PIECES,
  CLUSTER_SPREAD_SPEED,
  CRATER_RADIUS,
  MAYHEM_COLORS,
  DIG_DISTANCE,
  DIG_INTERVAL,
  DIG_MIN_SOLID,
  DIG_RADIUS,
  DIGS_PER_TURN,
  LEAPS_PER_TURN,
  PLAYER_RADIUS,
  ROUND_RESTART_DELAY,
  TURN_SETTLE_MAX,
  TURN_SETTLE_TIME,
  TURN_TIME,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants.ts'
import { Character } from './entities/Character.ts'
import { Projectile } from './entities/Projectile.ts'
import type {
  ClientMessage,
  Crater,
  MapInfo,
  PlayerId,
  ProjectileKind,
  ServerMessage,
  TurnPhase,
  TurnState,
  WorldState,
} from './protocol.ts'
import { decodeMask, type CustomMap } from './mapcodec.ts'
import { Terrain } from './terrain.ts'

const randomSeed = () => Math.floor(Math.random() * 2 ** 32)

export interface WorldOptions {
  /** Haritanın şeklini belirler. Verilmezse her dünya rastgele bir harita alır. */
  seed?: number
  /** Oyuna baştan eklenecek bot sayısı (tek başına mod için). */
  bots?: number
  /** Mayhem: botlar `Bot1`, `Bot2`... adını alır, her karakter farklı renkte çizilir. */
  mayhem?: boolean
  /** Çizilmiş harita: her tur bu harita kurulur, oyuncular verilen noktalarda doğar. */
  custom?: CustomMap
}

/**
 * Oyunun koordinatörü: mesajları ilgili nesnelere dağıtır, her tick'te
 * karakterleri, mermileri ve zemini ilerletir, sıra ve tur kurallarını işletir.
 * Şimdilik tarayıcıda (LocalGameClient), online'da sunucuda aynen çalışır.
 *
 * Sıra tabanlı akış (en az 2 karakter varken):
 *   active    sıradaki oyuncu TURN_TIME saniye boyunca yürür/zıplar/nişan alır, bir kez ateş eder
 *             (atıştan sonra da süre bitene kadar hareket edebilir)
 *   resolving süre bitince mermi bitip herkes yere oturana kadar bekler, sonra sıra geçer
 *   over      tek kişi kalınca (ya da kimse kalmayınca) kazanan duyurulur, sonra yeni harita
 * Tek karakter varken `waiting`: tur sistemi kapalı, serbest atış.
 */
export class World {
  private characters = new Map<PlayerId, Character>()
  private bots = new Map<PlayerId, BotBrain>()
  private projectiles: Projectile[] = []
  private seed: number
  private terrain: Terrain
  private craters: Crater[] = []
  private nextId = 1
  private nextProjectileId = 1

  private phase: TurnPhase = 'waiting'
  private currentId: PlayerId | null = null
  private timeLeft = 0
  private leapsLeft = LEAPS_PER_TURN
  private shotUsed = false
  private digsLeft = DIGS_PER_TURN
  /** Bir sonraki kazma darbesine kalan bekleme (saniye). */
  private digCooldown = 0
  /** handle() sırasında oluşan, herkese yayınlanması gereken olaylar; sonraki tick'te döner. */
  private queuedEvents: ServerMessage[] = []
  private winnerId: PlayerId | null = null
  /** resolving'de mermiler bittikten sonra geçen süre */
  private resolveIdle = 0
  /** over'da (ya da tek başına ölünce) geçen süre */
  private overTime = 0

  private readonly mayhem: boolean
  /** Çizilmiş harita varsa: kodlanmış hali (istemcilere gider), çözülmüş maske ve doğma noktaları. */
  private readonly customText: string | null = null
  private readonly customMask: Uint8Array | null = null
  private readonly spawns: { x: number; y: number }[] = []
  /** Bu turda henüz kullanılmamış doğma noktaları (karışık sırada). */
  private spawnQueue: { x: number; y: number }[] = []

  constructor({ seed = randomSeed(), bots = 0, mayhem = false, custom }: WorldOptions = {}) {
    this.mayhem = mayhem
    this.seed = seed
    const mask = custom ? decodeMask(custom.mask) : null
    if (custom && mask) {
      this.customText = custom.mask
      this.customMask = mask
      this.spawns = custom.spawns.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
    }
    this.terrain = new Terrain(seed, this.customMask)
    for (let i = 0; i < bots; i++) {
      this.addCharacter(mayhem ? `Bot${i + 1}` : bots > 1 ? `Bot ${i + 1}` : 'Bot', true)
    }
  }

  state(): WorldState {
    return {
      players: [...this.characters.values()].map((c) => c.toState()),
      projectiles: this.projectiles.map((p) => p.toState()),
      turn: this.turnState(),
    }
  }

  private turnState(): TurnState {
    return {
      phase: this.phase,
      currentId: this.currentId,
      timeLeft: this.timeLeft,
      winnerId: this.winnerId,
      leapsLeft: this.leapsLeft,
      shotUsed: this.shotUsed,
      digsLeft: this.digsLeft,
    }
  }

  private mapInfo(): MapInfo {
    const map: MapInfo = { seed: this.seed, craters: [...this.craters] }
    if (this.customText) map.mask = this.customText
    return map
  }

  /** `from`: mesajı gönderen oyuncu (bağlantıdan bilinir), join için null. */
  handle(from: PlayerId | null, msg: ClientMessage): ServerMessage[] {
    switch (msg.type) {
      case 'join': {
        const character = this.addCharacter(msg.name.trim().slice(0, 16), false)
        return [
          { type: 'joined', playerId: character.id, state: this.state(), map: this.mapInfo() },
        ]
      }
      case 'speed':
        return [] // sunucu işler (mayhem hızı dünyanın değil, sunucunun ayarı)
      case 'spectate': {
        // karakter eklemeden sadece izleyici: playerId boş
        return [{ type: 'joined', playerId: '', state: this.state(), map: this.mapInfo() }]
      }
      case 'input': {
        const character = this.characterOf(from)
        if (character && this.canAct(character)) {
          character.setInput(msg.dx, msg.jump, msg.aim)
        }
        return []
      }
      case 'leave': {
        if (from !== null) this.characters.delete(from)
        return []
      }
      case 'leap': {
        const character = this.characterOf(from)
        if (!character || !this.canAct(character) || !Number.isFinite(msg.aim)) return []
        if (!character.isGrounded(this.terrain)) return [] // havadayken skill kullanılamaz
        if (this.phase === 'active') {
          if (this.leapsLeft <= 0) return []
          this.leapsLeft--
        }
        character.leap(msg.aim, msg.power)
        return []
      }
      case 'dig': {
        const character = this.characterOf(from)
        if (!character || !this.canAct(character) || !Number.isFinite(msg.aim)) return []
        if (!character.isGrounded(this.terrain)) return [] // havadayken skill kullanılamaz
        if (this.digCooldown > 0) return [] // basılı tutarken hız sınırı
        character.aim = msg.aim
        const hole = {
          x: Math.round(character.x + Math.cos(msg.aim) * DIG_DISTANCE),
          y: Math.round(character.y + Math.sin(msg.aim) * DIG_DISTANCE),
          r: DIG_RADIUS,
        }
        // kazılacak toprak yoksa (boşluğa tıklandı) hak da bekleme de harcanmaz
        if (this.terrain.countSolid(hole.x, hole.y, hole.r) < DIG_MIN_SOLID) return []
        if (this.phase === 'active') {
          if (this.digsLeft <= 0) return []
          this.digsLeft--
        }
        this.digCooldown = DIG_INTERVAL
        this.terrain.carve(hole.x, hole.y, hole.r)
        this.craters.push(hole)
        // delik herkese gitmeli, handle() sadece göndericiye cevap verir: sonraki tick'te yayınlanır
        this.queuedEvents.push({ type: 'crater', blast: false, ...hole })
        return []
      }
      case 'beam': {
        const character = this.characterOf(from)
        if (!character || !this.canAct(character) || !Number.isFinite(msg.aim)) return []
        if (character.beamUsed) return [] // round başına tek hak
        if (this.phase === 'active') {
          if (this.shotUsed) return [] // ışın turdaki atış hakkını harcar
          this.shotUsed = true
        }
        character.beamUsed = true
        character.aim = msg.aim
        const beam = {
          x: Math.round(character.x),
          y: Math.round(character.y),
          r: BEAM_HALF_WIDTH,
          a: msg.aim,
          len: BEAM_LENGTH,
        }
        this.terrain.carveBeam(beam.x, beam.y, beam.a, beam.len, beam.r)
        this.craters.push(beam)
        this.queuedEvents.push({ type: 'crater', blast: false, ...beam })
        // ışına değen herkes (kendisi hariç) hasar alır: karakter dairesi dikdörtgene değiyorsa
        const cos = Math.cos(beam.a)
        const sin = Math.sin(beam.a)
        for (const c of this.characters.values()) {
          if (c === character || !c.alive) continue
          const dx = c.x - beam.x
          const dy = c.y - beam.y
          const along = dx * cos + dy * sin
          const across = -dx * sin + dy * cos
          const outX = Math.max(0, -along, along - beam.len)
          const outY = Math.max(0, Math.abs(across) - beam.r)
          if (Math.hypot(outX, outY) <= PLAYER_RADIUS) c.damage(BEAM_DAMAGE)
        }
        return []
      }
      case 'endTurn': {
        // sadece sırası gelen, atışını yapmış oyuncu: kalan süreyi beklemeden sırayı bitirir
        const character = this.characterOf(from)
        if (character && this.phase === 'active' && this.canAct(character) && this.shotUsed) {
          this.endTurn()
        }
        return []
      }
      case 'cluster': {
        const character = this.characterOf(from)
        if (!character || !this.canAct(character) || !Number.isFinite(msg.aim)) return []
        if (character.clustersLeft <= 0) return []
        if (this.phase === 'active' && this.shotUsed) return [] // turdaki tek atış hakkı
        character.clustersLeft--
        this.fire(character, msg.aim, msg.power, 'cluster')
        return []
      }
      case 'split': {
        // sadece sahibi, uçmakta olan kendi mermisini bölebilir (sıra bitmiş olsa da)
        if (from !== null && this.characters.get(from)?.alive) this.split(from)
        return []
      }
      case 'fire': {
        const character = this.characterOf(from)
        if (!character || !this.canAct(character) || !Number.isFinite(msg.aim)) return []
        this.fire(character, msg.aim, msg.power)
        return []
      }
    }
  }

  private addCharacter(name: string, isBot: boolean): Character {
    const id = String(this.nextId++)
    const spawn = this.spawnPoint()
    const character = new Character(id, name, spawn.x, spawn.y)
    if (this.mayhem) character.color = MAYHEM_COLORS[this.characters.size % MAYHEM_COLORS.length]
    this.characters.set(id, character)
    if (isBot) this.bots.set(id, new BotBrain(this.mayhem))
    return character
  }

  private characterOf(id: PlayerId | null): Character | undefined {
    return id === null ? undefined : this.characters.get(id)
  }

  /** Şu an hareket edip ateş edebilir mi? */
  private canAct(character: Character): boolean {
    if (!character.alive) return false
    if (this.phase === 'waiting') return true // rakip yok: serbest atış
    return this.phase === 'active' && character.id === this.currentId
  }

  /** Turda tek atış hakkı var; atıştan sonra süre bitene kadar hareket serbest. */
  private fire(character: Character, aim: number, power: number, kind: ProjectileKind = 'normal') {
    if (this.phase === 'active') {
      if (this.shotUsed) return
      this.shotUsed = true
    }
    this.projectiles.push(character.shoot(aim, power, `b${this.nextProjectileId++}`, kind))
  }

  /** Sahibinin uçan parçalanan mermilerini CLUSTER_PIECES küçük parçaya böler; parçalar aşağı yağar. */
  private split(ownerId: PlayerId) {
    const next: Projectile[] = []
    for (const p of this.projectiles) {
      if (p.owner !== ownerId || p.kind !== 'cluster') {
        next.push(p)
        continue
      }
      const v = p.velocity
      for (let i = 0; i < CLUSTER_PIECES; i++) {
        const offset = (i - (CLUSTER_PIECES - 1) / 2) * CLUSTER_SPREAD_SPEED
        next.push(
          new Projectile(
            `b${this.nextProjectileId++}`,
            p.owner,
            p.x,
            p.y,
            v.x * 0.3 + offset,
            Math.max(v.y, 0) + CLUSTER_DROP_SPEED,
            'piece',
          ),
        )
      }
    }
    this.projectiles = next
  }

  /** Simülasyonu `dt` saniye ilerletir. Oluşan olayları (çukur, yeni tur vb.) döndürür. */
  tick(dt: number): ServerMessage[] {
    const events: ServerMessage[] = this.queuedEvents
    this.queuedEvents = []
    this.digCooldown = Math.max(0, this.digCooldown - dt)

    this.runBot(dt)

    for (const character of this.characters.values()) {
      if (!character.alive) continue
      character.update(dt, this.terrain, this.canAct(character))
      // zemin oyulup ekranın altına tamamen düştüyse ölür
      if (character.y - PLAYER_RADIUS > WORLD_HEIGHT) character.kill()
    }

    this.collideCharacters()

    const targets = [...this.characters.values()].filter((c) => c.alive)
    const flying: Projectile[] = []
    for (const projectile of this.projectiles) {
      const status = projectile.step(dt, this.terrain, targets)
      if (status === 'flying') {
        flying.push(projectile)
      } else if (status === 'hit') {
        const crater = {
          x: Math.round(projectile.x),
          y: Math.round(projectile.y),
          r: Math.max(2, Math.round(CRATER_RADIUS * projectile.strength)),
        }
        this.terrain.carve(crater.x, crater.y, crater.r)
        this.craters.push(crater)
        this.applyBlast(crater.x, crater.y, projectile.strength)
        events.push({ type: 'crater', blast: true, ...crater })
      }
    }
    this.projectiles = flying

    this.advanceTurn(dt, events)
    return events
  }

  /** Sırası botta ise: nişan alır, gerekirse yürür, vakti gelince ateş eder. */
  private runBot(dt: number) {
    // uçmakta olan parçalanan mermisini doğru anda bölmek (sıra bitmiş olsa da)
    if (this.mayhem) {
      for (const projectile of this.projectiles) {
        if (projectile.kind !== 'cluster') continue
        const brain = this.bots.get(projectile.owner)
        const owner = this.characters.get(projectile.owner)
        if (!brain || !owner?.alive) continue
        const enemies = [...this.characters.values()].filter((c) => c.alive && c.id !== owner.id)
        if (brain.wantsSplit(projectile, enemies, owner)) this.split(owner.id)
      }
    }

    if (this.phase !== 'active' || this.currentId === null) return
    const brain = this.bots.get(this.currentId)
    const me = this.characters.get(this.currentId)
    if (!brain || !me?.alive) return
    const enemies = [...this.characters.values()].filter((c) => c.alive && c.id !== me.id)
    const action = brain.update(dt, me, enemies, this.terrain)
    me.setInput(action.dx, action.jump, action.aim)
    if (action.leap) this.handle(me.id, { type: 'leap', ...action.leap })
    if (action.dig !== null) this.handle(me.id, { type: 'dig', aim: action.dig })
    if (action.fire) {
      const { aim, power, kind } = action.fire
      if (kind === 'beam') this.handle(me.id, { type: 'beam', aim })
      else if (kind === 'cluster') this.handle(me.id, { type: 'cluster', aim, power })
      else this.fire(me, aim, power)
      // normal ve kamehameha atışı sırayı hemen bitirir; parçalanan mermi bölünene kadar uçar,
      // sıra bitince mermi yok olana dek beklenir (resolving)
      this.timeLeft = 0
    }
  }

  /** Sıra, kazanan ve yeni tur kurallarını işletir. */
  private advanceTurn(dt: number, events: ServerMessage[]) {
    const alive = [...this.characters.values()].filter((c) => c.alive)

    // rakip kalmadıysa tur sistemi kapanır
    if (this.phase !== 'waiting' && this.characters.size < 2) {
      this.phase = 'waiting'
      this.currentId = null
      this.winnerId = null
      this.projectiles = []
    }

    switch (this.phase) {
      case 'waiting': {
        if (this.characters.size >= 2) {
          events.push(this.startNewRound())
        } else if (this.characters.size === 1 && alive.length === 0) {
          // tek başına ölünce kısa bekleyip yeniden doğar
          this.overTime += dt
          if (this.overTime >= ROUND_RESTART_DELAY) events.push(this.startNewRound())
        } else {
          this.overTime = 0
        }
        break
      }
      case 'active': {
        this.timeLeft = Math.max(0, this.timeLeft - dt)
        const current = this.characterOf(this.currentId)
        if (alive.length <= 1) this.finishRound(alive)
        else if (!current?.alive || this.timeLeft <= 0) this.endTurn()
        break
      }
      case 'resolving': {
        if (this.projectiles.length > 0) {
          this.resolveIdle = 0
          break
        }
        this.resolveIdle += dt
        const settled = alive.every((c) => c.isGrounded(this.terrain) && !c.sliding)
        if ((this.resolveIdle >= TURN_SETTLE_TIME && settled) || this.resolveIdle >= TURN_SETTLE_MAX) {
          if (alive.length <= 1) this.finishRound(alive)
          else this.nextTurn(alive)
        }
        break
      }
      case 'over': {
        this.overTime += dt
        if (this.overTime >= ROUND_RESTART_DELAY) events.push(this.startNewRound())
        break
      }
    }
  }

  /** Süre bitti: kimse bir şey yapamaz, mermi ve düşenler yerine oturunca sıra geçer. */
  private endTurn() {
    this.phase = 'resolving'
    this.resolveIdle = 0
  }

  /** Sırayı, eklenme sırasına göre bir sonraki canlı oyuncuya verir. */
  private nextTurn(alive: Character[]) {
    const order = [...this.characters.keys()]
    const start = this.currentId === null ? -1 : order.indexOf(this.currentId)
    for (let i = 1; i <= order.length; i++) {
      const id = order[(start + i) % order.length]
      if (alive.some((c) => c.id === id)) {
        this.startTurn(id)
        return
      }
    }
    this.finishRound(alive)
  }

  private startTurn(id: PlayerId) {
    this.phase = 'active'
    this.currentId = id
    this.timeLeft = TURN_TIME
    this.leapsLeft = LEAPS_PER_TURN
    this.shotUsed = false
    this.digsLeft = DIGS_PER_TURN
    this.digCooldown = 0
    this.resolveIdle = 0
    this.bots.get(id)?.reset()
  }

  private finishRound(alive: Character[]) {
    this.phase = 'over'
    this.currentId = null
    this.winnerId = alive.length === 1 ? alive[0].id : null // 0 kişi kaldıysa berabere
    this.overTime = 0
  }

  /** Patlama merkezine yakın oyunculara hasar verir (kenara doğru azalan). */
  /** `strength`: patlamanın hasar, yarıçap ve savrulma çarpanı (parçalar 0.3). */
  private applyBlast(x: number, y: number, strength = 1) {
    const reach = BLAST_RADIUS * strength + PLAYER_RADIUS
    for (const c of this.characters.values()) {
      if (!c.alive) continue
      const distance = Math.hypot(c.x - x, c.y - y)
      if (distance > reach) continue
      const falloff = 1 - distance / reach
      c.damage(Math.max(1, Math.round(BLAST_MAX_DAMAGE * strength * falloff)))
      // patlama merkezinden uzağa savurur; hafif yukarı eğimli ki yerdekiler de kalksın
      const ux = c.x - x
      const uy = c.y - y - 12
      const len = Math.hypot(ux, uy) || 1
      const push = BLAST_KNOCKBACK * strength * falloff
      c.addVelocity((ux / len) * push, (uy / len) * push)
    }
  }

  /**
   * Karakterler birbirinin içine giremez: çakışma kadar ayrılırlar (zemine çarpmadan),
   * çarpışma hızı itme olarak aktarılır, temas yüzeyinde sürtünme göreli kaymayı yavaşlatır.
   */
  private collideCharacters() {
    const list = [...this.characters.values()].filter((c) => c.alive)
    const minDist = PLAYER_RADIUS * 2
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]
        const b = list[j]
        const dx = b.x - a.x
        const dy = b.y - a.y
        const dist = Math.hypot(dx, dy)
        if (dist >= minDist) continue
        // temas normali a'dan b'ye (tam üst üste ise yatay)
        const nx = dist > 1e-6 ? dx / dist : 1
        const ny = dist > 1e-6 ? dy / dist : 0

        // hız aktarımı (eşit kütle): yaklaşıyorlarsa normal yönünde, ayrıca teğet yönünde sürtünme
        const va = a.velocity
        const vb = b.velocity
        const rx = va.x - vb.x
        const ry = va.y - vb.y
        const vn = rx * nx + ry * ny
        if (vn > 0) {
          const jn = ((1 + CHARACTER_RESTITUTION) * vn) / 2
          const tx = -ny
          const ty = nx
          const vt = rx * tx + ry * ty
          const jt = Math.max(-CHARACTER_FRICTION * jn, Math.min(CHARACTER_FRICTION * jn, vt / 2))
          a.addVelocity(-jn * nx - jt * tx, -jn * ny - jt * ty)
          b.addVelocity(jn * nx + jt * tx, jn * ny + jt * ty)
        }

        // konum düzeltmesi: yarı yarıya ayır, zemin engelliyorsa kalanı serbest olana yükle
        const overlap = minDist - dist
        a.shift((-nx * overlap) / 2, (-ny * overlap) / 2, this.terrain)
        b.shift((nx * overlap) / 2, (ny * overlap) / 2, this.terrain)
        const left = minDist - Math.hypot(b.x - a.x, b.y - a.y)
        if (left > 0.5) {
          a.shift(-nx * left, -ny * left, this.terrain)
          const left2 = minDist - Math.hypot(b.x - a.x, b.y - a.y)
          if (left2 > 0.5) b.shift(nx * left2, ny * left2, this.terrain)
        }
      }
    }
  }

  /** Yeni harita kurar, mermileri temizler, herkesi canı dolu yeniden doğurur, sırayı başlatır. */
  private startNewRound(): ServerMessage {
    this.seed = randomSeed()
    this.terrain = new Terrain(this.seed, this.customMask)
    this.craters = []
    this.spawnQueue = [] // her tur doğma noktaları yeniden karıştırılır
    this.projectiles = []
    this.winnerId = null
    this.overTime = 0
    for (const c of this.characters.values()) {
      const spawn = this.spawnPoint()
      c.respawn(spawn.x, spawn.y)
    }
    if (this.characters.size >= 2) {
      // ilk sıra rastgele bir oyuncuya
      const ids = [...this.characters.keys()]
      this.startTurn(ids[Math.floor(Math.random() * ids.length)])
    } else {
      this.phase = 'waiting'
      this.currentId = null
    }
    return { type: 'round', state: this.state(), map: this.mapInfo() }
  }

  /**
   * Doğma noktası. Çizilmiş haritada noktalar varsa onlardan biri (bir turda herkes farklı
   * noktada, noktalar bitince yeniden), yoksa rastgele, yerde duran bir yer.
   */
  private spawnPoint(): { x: number; y: number } {
    if (this.spawns.length > 0) {
      if (this.spawnQueue.length === 0) {
        this.spawnQueue = [...this.spawns]
        for (let i = this.spawnQueue.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[this.spawnQueue[i], this.spawnQueue[j]] = [this.spawnQueue[j], this.spawnQueue[i]]
        }
      }
      return this.placeAt(this.spawnQueue.pop()!)
    }
    return this.randomSpawnPoint()
  }

  /** Noktayı dünya içine alır; toprağın içindeyse karakter sığana kadar yukarı çıkarır. Boşluktaysa düşer. */
  private placeAt(p: { x: number; y: number }): { x: number; y: number } {
    const x = Math.max(PLAYER_RADIUS, Math.min(WORLD_WIDTH - PLAYER_RADIUS, p.x))
    let y = Math.max(PLAYER_RADIUS + 1, Math.min(WORLD_HEIGHT - PLAYER_RADIUS, p.y))
    const blocked = (cy: number) => {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
        if (this.terrain.isSolid(x + Math.cos(a) * PLAYER_RADIUS, cy + Math.sin(a) * PLAYER_RADIUS)) return true
      }
      return this.terrain.isSolid(x, cy)
    }
    while (y > PLAYER_RADIUS + 1 && blocked(y)) y--
    return { x, y }
  }

  /** Rastgele, yerde duran bir doğma noktası. Çevresindeki en yüksek zeminin üstüne yerleşir. */
  private randomSpawnPoint(): { x: number; y: number } {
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
