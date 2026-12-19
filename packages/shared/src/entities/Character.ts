import {
  GRAVITY,
  JUMP_BUFFER_TIME,
  JUMP_MIN_SPEED,
  JUMP_SPEED,
  GROUND_FRICTION,
  MAX_AIR_JUMPS,
  MUZZLE_DISTANCE,
  CLUSTERS_PER_ROUND,
  CLUSTER_SPEED_FACTOR,
  PLAYER_MAX_HP,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_STEP_HEIGHT,
  WORLD_WIDTH,
} from '../constants.ts'
import type { Player, PlayerId } from '../protocol.ts'
import type { Terrain } from '../terrain.ts'
import { powerToLeapSpeed, powerToSpeed } from '../weapon.ts'
import type { ProjectileKind } from '../protocol.ts'
import { Projectile } from './Projectile.ts'

/** Çarpışma testinde topun çevresinde denenen noktalar. */
const CIRCLE_POINTS = Array.from({ length: 32 }, (_, i) => {
  const a = (i / 32) * Math.PI * 2
  return [Math.cos(a) * PLAYER_RADIUS, Math.sin(a) * PLAYER_RADIUS] as const
})

/** Oyuncunun karakteri: konum, hız, hareket ve zemin çarpışması. */
export class Character {
  readonly id: PlayerId
  readonly name: string
  x: number
  y: number
  /** Silahın baktığı yön, radyan (0 = sağ). */
  aim = 0
  hp = PLAYER_MAX_HP
  /** Kamehameha kullanıldı mı. Round başına bir kez: herkes ölüp yeni harita gelince yenilenir. */
  beamUsed = false
  /** Bu roundda kalan parçalanan mermi hakkı. */
  clustersLeft = CLUSTERS_PER_ROUND
  /** Ayırt edici renk (mayhem), yoksa null. */
  color: string | null = null

  private vx = 0
  private vy = 0
  /** Son update'teki yürüme hızı (girdiden), çarpışmada göreli hız hesabına katılır. */
  private walkVx = 0
  /** Normal zıplama yükselişte mi (tuş bırakılınca kısalabilir). Uzak zıplama kısalmaz. */
  private jumping = false
  /** Son tick sonunda yere basıyor muydu (istemciye bildirilir). */
  private onGround = true
  private inputDx = 0
  private inputJump = false
  /** Zıplama tuşuna yeni basıldı, bir sonraki tick'te işlenecek. */
  private jumpQueued = false
  private airJumpsLeft = MAX_AIR_JUMPS
  /** Havada basılıp henüz kullanılamayan zıplamanın kalan hatırlanma süresi (saniye). */
  private jumpBuffer = 0

  constructor(id: PlayerId, name: string, x: number, y: number) {
    this.id = id
    this.name = name
    this.x = x
    this.y = y
  }

  get alive(): boolean {
    return this.hp > 0
  }

  damage(amount: number) {
    this.hp = Math.max(0, this.hp - amount)
  }

  kill() {
    this.hp = 0
  }

  /** Yeni turda: canı doldurur, durumu sıfırlar ve verilen noktaya yerleştirir. */
  respawn(x: number, y: number) {
    this.x = x
    this.y = y
    this.aim = 0
    this.hp = PLAYER_MAX_HP
    this.clustersLeft = CLUSTERS_PER_ROUND
    this.beamUsed = false // yeni turda kamehameha hakkı yenilenir
    this.vx = 0
    this.vy = 0
    this.jumping = false
    this.onGround = false
    this.inputDx = 0
    this.inputJump = false
    this.jumpQueued = false
    this.jumpBuffer = 0
    this.airJumpsLeft = MAX_AIR_JUMPS
  }

  /** İstemciden gelen girdi. Geçersiz değerler yok sayılır. */
  setInput(dx: number, jump: boolean, aim: number) {
    if (Number.isFinite(aim)) this.aim = aim
    this.inputDx = Number.isFinite(dx) ? clamp(dx, -1, 1) : 0
    const pressed = jump === true
    if (pressed && !this.inputJump) this.jumpQueued = true // yeni basış
    this.inputJump = pressed
  }

  /**
   * `canAct` false ise (sıra başkasında ya da ateş edildi) girdiler yok sayılır;
   * yerçekimi yine işler, karakter olduğu yerde düşer.
   */
  update(dt: number, terrain: Terrain, canAct = true) {
    if (!canAct) {
      this.jumpQueued = false
      this.jumpBuffer = 0
    }
    const inputDx = canAct ? this.inputDx : 0
    this.walkVx = inputDx * PLAYER_SPEED
    const inputJump = canAct && this.inputJump
    const grounded = this.isGrounded(terrain)
    if (grounded) this.airJumpsLeft = MAX_AIR_JUMPS

    // uzak zıplamadan kalan yatay hız: havada sabit, yere değince hızla söner
    if (grounded && this.vy >= 0) {
      this.vx *= Math.exp(-GROUND_FRICTION * dt)
      if (Math.abs(this.vx) < 1) this.vx = 0
    }
    const blocked = this.moveX((inputDx * PLAYER_SPEED + this.vx) * dt, grounded, terrain)
    if (blocked) this.vx = 0 // duvara çarpınca fırlatma hızı biter

    // zıplama: yerde normal, havada kalan ek zıplama hakkı varsa çift zıplama
    if (this.jumpQueued) {
      this.jumpQueued = false
      if (this.isGrounded(terrain)) {
        this.startJump()
      } else if (this.airJumpsLeft > 0) {
        this.airJumpsLeft--
        this.startJump()
      } else {
        // havada ve zıplama hakkı yok: yere değmek üzereyse kaçmasın diye kısa süre hatırla
        this.jumpBuffer = JUMP_BUFFER_TIME
      }
    } else if (this.jumpBuffer > 0) {
      this.jumpBuffer -= dt
      if (this.vy >= 0 && this.isGrounded(terrain)) {
        this.jumpBuffer = 0
        this.startJump()
      }
    }
    if (this.vy >= 0) this.jumping = false
    // tuş bırakıldıysa yükseliş kısa kesilir: basış süresi zıplama yüksekliğini belirler
    if (this.jumping && !inputJump && this.vy < -JUMP_MIN_SPEED) this.vy = -JUMP_MIN_SPEED

    this.vy += GRAVITY * dt
    this.moveY(this.vy * dt, terrain)
    this.onGround = this.isGrounded(terrain)
  }

  /** Çarpışma hesabı için anlık hız: dış hız + yürüme. */
  get velocity(): { x: number; y: number } {
    return { x: this.vx + this.walkVx, y: this.vy }
  }

  /** Hâlâ savrulup kayıyor mu (sıra geçişi bunun durmasını bekler). */
  get sliding(): boolean {
    return Math.abs(this.vx) > 5
  }

  /** Dış hıza ekleme yapar (patlama, karakter çarpışması). */
  addVelocity(dvx: number, dvy: number) {
    this.vx += dvx
    this.vy += dvy
    if (dvy < 0) this.jumping = false
  }

  /** Konumu zemine çarpmadan kaydırır (karakterler birbirini iterken). */
  shift(dx: number, dy: number, terrain: Terrain) {
    if (dx !== 0) this.moveX(dx, this.isGrounded(terrain), terrain)
    if (dy !== 0) this.moveY(dy, terrain)
  }

  private startJump() {
    this.vy = -JUMP_SPEED
    this.jumping = true
  }

  /** Uzak zıplama: verilen yöne, güce (0..1) göre fırlar. Mermiden çok daha yavaş. */
  leap(aim: number, power: number) {
    this.aim = aim
    const speed = powerToLeapSpeed(power)
    this.vx = Math.cos(aim) * speed
    this.vy = Math.sin(aim) * speed
    this.jumping = false
  }

  /** Namlu ucundan, verilen açıyla ve güçle (0..1) bir mermi üretir. */
  shoot(aim: number, power: number, projectileId: string, kind: ProjectileKind = 'normal'): Projectile {
    this.aim = aim
    return this.makeProjectile(aim, power, projectileId, kind)
  }

  /** `shoot` ile aynı mermiyi üretir ama karakteri değiştirmez (bot simülasyonu için). */
  makeProjectile(aim: number, power: number, projectileId: string, kind: ProjectileKind = 'normal'): Projectile {
    const cos = Math.cos(aim)
    const sin = Math.sin(aim)
    const speed = powerToSpeed(power) * (kind === 'cluster' ? CLUSTER_SPEED_FACTOR : 1)
    return new Projectile(
      projectileId,
      this.id,
      this.x + cos * MUZZLE_DISTANCE,
      this.y + sin * MUZZLE_DISTANCE,
      cos * speed,
      sin * speed,
      kind,
    )
  }

  toState(): Player {
    return {
      id: this.id,
      name: this.name,
      x: this.x,
      y: this.y,
      aim: this.aim,
      hp: this.hp,
      grounded: this.onGround,
      beamUsed: this.beamUsed,
      clustersLeft: this.clustersLeft,
      color: this.color,
    }
  }

  /** Top (cx, cy) konumunda zemine değiyor mu? */
  private hits(cx: number, cy: number, terrain: Terrain): boolean {
    if (terrain.isSolid(cx, cy)) return true
    for (const [ox, oy] of CIRCLE_POINTS) {
      if (terrain.isSolid(cx + ox, cy + oy)) return true
    }
    return false
  }

  isGrounded(terrain: Terrain): boolean {
    return this.hits(this.x, this.y + 1, terrain)
  }

  /**
   * Yatay hareket: 1 piksellik adımlarla, yerdeyken küçük yokuşları tırmanır.
   * Bir engele çarpıp ilerleyemezse true döner.
   */
  private moveX(move: number, grounded: boolean, terrain: Terrain): boolean {
    let remaining = Math.abs(move)
    const dir = Math.sign(move)
    while (remaining > 1e-6) {
      const step = Math.min(1, remaining)
      remaining -= step
      const nx = clamp(this.x + dir * step, PLAYER_RADIUS, WORLD_WIDTH - PLAYER_RADIUS)
      if (!this.hits(nx, this.y, terrain)) {
        this.x = nx
        continue
      }
      if (!grounded) return true
      let climbed = false
      for (let up = 1; up <= PLAYER_STEP_HEIGHT; up++) {
        if (!this.hits(nx, this.y - up, terrain)) {
          this.x = nx
          this.y -= up
          climbed = true
          break
        }
      }
      if (!climbed) return true
    }
    return false
  }

  /** Dikey hareket: 1 piksellik adımlarla, bir şeye çarpınca durur. */
  private moveY(move: number, terrain: Terrain) {
    let remaining = Math.abs(move)
    const dir = Math.sign(move)
    while (remaining > 1e-6) {
      const step = Math.min(1, remaining)
      remaining -= step
      const ny = this.y + dir * step
      if (ny < PLAYER_RADIUS || this.hits(this.x, ny, terrain)) {
        this.vy = 0
        return
      }
      this.y = ny
    }
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}
