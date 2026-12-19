import { BLAST_RADIUS, LEAPS_PER_TURN, PLAYER_RADIUS } from './constants.ts'
import type { Character } from './entities/Character.ts'
import type { Projectile } from './entities/Projectile.ts'
import type { ProjectileKind } from './protocol.ts'
import type { Terrain } from './terrain.ts'

/** Botun atış türü: normal mermi, parçalanan mermi ya da kamehameha. */
export type BotShot = 'normal' | 'cluster' | 'beam'

export interface BotAction {
  /** Yürüme yönü (-1, 0, 1) */
  dx: number
  /** Zıplama tuşu basılı mı */
  jump: boolean
  /** Silahın baktığı yön */
  aim: number
  /** Doluysa bu turda ateş et */
  fire: { aim: number; power: number; kind: BotShot } | null
  /** Doluysa uzak zıplama yap */
  leap: { aim: number; power: number } | null
  /** Doluysa o yöne bir kazma darbesi at */
  dig: number | null
}

interface Plan {
  aim: number
  power: number
  /** Simülasyonda mermi hedefin ne kadar uzağına düştü (piksel) */
  miss: number
}

/** Ateş etmeden önce "düşünme" süresi: oyuncu botun nişan aldığını görsün. */
const THINK_TIME = 1
/** Hedefe yaklaşırken ne sıklıkta yeniden hesaplanır */
const WALK_STEP = 0.5
/** Bir turda en fazla bu kadar saniye yürür */
const MAX_WALK = 1.5
/** Bot kusursuz olmasın diye eklenen hata (radyan / güç oranı) */
const AIM_NOISE = 0.03
const POWER_NOISE = 0.04
/** Yetenekli bot: bu mesafeden uzak hedefe zıplayarak yaklaşır, takılırsa zıplar/kazar */
const LEAP_MIN_DISTANCE = 320
const STUCK_CHECK = 0.3
/** Parçalanan mermi hedefin bu kadar yakınından geçerken bölünür (yatay, piksel) */
const SPLIT_RANGE = 60

/**
 * Basit rakip: en yakın düşmanı seçer, birçok (açı, güç) kombinasyonunu gerçek
 * mermi fiziğiyle simüle edip hedefe en yakın düşeni seçer, biraz hata ekleyip ateş eder.
 * Menzil yetmiyorsa kısa süre hedefe doğru yürür.
 *
 * `skills` açıksa (mayhem): her turda rastgele bir silah seçer (normal, parçalanan, kamehameha),
 * uzak hedefe uzak zıplamayla yaklaşır, engele takılırsa zıplar ve kazar.
 */
export class BotBrain {
  private readonly skills: boolean
  private elapsed = 0
  private walked = 0
  private walkTimer = 0
  private plan: Plan | null = null
  /** Simülasyonda mermiyi durduran rakipler (update'te güncellenir). */
  private targets: Character[] = []
  private shot: BotShot = 'normal'
  private leapsUsed = 0
  private lastLeapAt = -10
  private jumpTimer = 0
  private stuckTimer = 0
  private stuckLastX = 0
  private stuckCount = 0
  private digTimer = 0

  constructor(skills = false) {
    this.skills = skills
  }

  /** Her yeni sırada çağrılır. */
  reset() {
    this.elapsed = 0
    this.walked = 0
    this.walkTimer = 0
    this.plan = null
    this.leapsUsed = 0
    this.lastLeapAt = -10
    this.jumpTimer = 0
    this.stuckTimer = 0
    this.stuckCount = 0
    this.digTimer = 0
    this.shot = this.skills ? this.pickShot() : 'normal'
  }

  /** Bu turdaki atış türü; elde olmayan silah seçilmez (ağırlıklı rastgele). */
  private pickShot(): BotShot {
    const r = Math.random()
    if (r < 0.4) return 'normal'
    if (r < 0.75) return 'cluster'
    return 'beam'
  }

  update(dt: number, me: Character, enemies: Character[], terrain: Terrain): BotAction {
    this.elapsed += dt
    const target = nearest(me, enemies)
    // simülasyonda sadece hedefi dikkate al: her rakibi test etmek 10 botlu oyunda tick'i uzatıyordu
    this.targets = target ? [target] : []
    const idle: BotAction = { dx: 0, jump: false, aim: me.aim, fire: null, leap: null, dig: null }
    if (!target) return idle

    // elde olmayan silahtan vazgeç (kamehameha round başına bir kez, parçalanan mermi sınırlı)
    if (this.shot === 'beam' && me.beamUsed) this.shot = 'normal'
    if (this.shot === 'cluster' && me.clustersLeft <= 0) this.shot = 'normal'

    const toward = Math.atan2(target.y - me.y, target.x - me.x)
    if (this.elapsed < THINK_TIME) return { ...idle, aim: toward }

    // kamehameha: aradaki toprağı siler, nişan düz hedefe, hesaplama gerekmez
    if (this.shot === 'beam') {
      return { ...idle, aim: toward, fire: { aim: toward + gaussian() * 0.01, power: 1, kind: 'beam' } }
    }

    // uzak hedefe uzak zıplamayla yaklaş (yerdeyken, turda en fazla LEAPS_PER_TURN kez)
    const distance = Math.hypot(target.x - me.x, target.y - me.y)
    if (
      this.skills &&
      this.leapsUsed < LEAPS_PER_TURN &&
      distance > LEAP_MIN_DISTANCE &&
      this.elapsed - this.lastLeapAt > 1.2 &&
      me.isGrounded(terrain)
    ) {
      this.leapsUsed++
      this.lastLeapAt = this.elapsed
      this.plan = null
      const side = Math.sign(target.x - me.x) || 1
      const aim = side > 0 ? -Math.PI / 4 : (-3 * Math.PI) / 4
      return { ...idle, aim, leap: { aim, power: 0.8 } }
    }
    // zıpladıktan hemen sonra havadayken plan yapma: yere inmesini bekle
    if (this.skills && this.elapsed - this.lastLeapAt < 1.2) return { ...idle, aim: toward }

    const plan = (this.plan ??= this.search(me, target, terrain))
    if (plan.miss <= BLAST_RADIUS * 0.8 || this.walked >= MAX_WALK) {
      return {
        ...idle,
        aim: plan.aim,
        fire: {
          aim: plan.aim + gaussian() * AIM_NOISE,
          power: Math.max(0, Math.min(1, plan.power + gaussian() * POWER_NOISE)),
          kind: this.shot,
        },
      }
    }

    // yetmiyor: hedefe doğru yürü, biraz sonra yeniden hesapla
    this.walked += dt
    this.walkTimer += dt
    if (this.walkTimer >= WALK_STEP) {
      this.walkTimer = 0
      this.plan = null
    }
    const dx = Math.sign(target.x - me.x) || 1
    const action: BotAction = { ...idle, dx, aim: plan.aim }

    if (this.skills) {
      // engele takıldıysa önce zıpla, hâlâ takılıysa o yönde kaz
      this.stuckTimer += dt
      if (this.stuckTimer >= STUCK_CHECK) {
        this.stuckCount = Math.abs(me.x - this.stuckLastX) < 6 ? this.stuckCount + 1 : 0
        this.stuckLastX = me.x
        this.stuckTimer = 0
        if (this.stuckCount >= 1) this.jumpTimer = 0.2
      }
      this.jumpTimer = Math.max(0, this.jumpTimer - dt)
      action.jump = this.jumpTimer > 0
      this.digTimer = Math.max(0, this.digTimer - dt)
      if (this.stuckCount >= 2 && this.digTimer <= 0 && me.isGrounded(terrain)) {
        action.dig = dx > 0 ? 0 : Math.PI
        this.digTimer = 0.15
      }
    }
    return action
  }

  /**
   * Uçmakta olan parçalanan mermisini ne zaman bölmeli: hedefin üstünden geçerken
   * (yatay yakınlık) ve hedeften yüksekteyken, ki parçalar yağmur gibi üstüne düşsün.
   */
  wantsSplit(projectile: Projectile, enemies: Character[], me: Character): boolean {
    const target = nearest(me, enemies)
    if (!target) return false
    const v = projectile.velocity
    return (
      Math.abs(projectile.x - target.x) <= SPLIT_RANGE &&
      projectile.y < target.y - 25 &&
      v.y > -150
    )
  }

  private search(me: Character, target: Character, terrain: Terrain): Plan {
    let best: Plan = { aim: 0, power: 1, miss: Infinity }
    for (let deg = -177; deg <= 180; deg += 3) {
      const aim = (deg * Math.PI) / 180
      for (let power = 0.1; power <= 1.0001; power += 0.05) {
        const hit = this.simulate(me, aim, power, terrain)
        let miss = Math.hypot(hit.x - target.x, hit.y - target.y)
        // kendi ayağının dibine düşen atışı seçme
        if (Math.hypot(hit.x - me.x, hit.y - me.y) < BLAST_RADIUS + PLAYER_RADIUS + 8) miss += 500
        if (miss < best.miss) best = { aim, power, miss }
      }
    }
    return best
  }

  /** Mermiyi gerçek fizikle uçurur, son konumunu döndürür. */
  private simulate(me: Character, aim: number, power: number, terrain: Terrain) {
    const kind: ProjectileKind = this.shot === 'cluster' ? 'cluster' : 'normal'
    const projectile = me.makeProjectile(aim, power, 'sim', kind)
    for (let i = 0; i < 900; i++) {
      if (projectile.step(1 / 60, terrain, this.targets) !== 'flying') break
    }
    return { x: projectile.x, y: projectile.y }
  }
}

function nearest(me: Character, enemies: Character[]): Character | undefined {
  let best: Character | undefined
  let bestDist = Infinity
  for (const e of enemies) {
    const d = Math.hypot(e.x - me.x, e.y - me.y)
    if (d < bestDist) {
      best = e
      bestDist = d
    }
  }
  return best
}

/** Standart normal dağılımlı rastgele sayı (Box-Muller). */
function gaussian(): number {
  const u = 1 - Math.random()
  const v = Math.random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}
