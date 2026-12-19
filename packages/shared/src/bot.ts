import { BLAST_RADIUS, PLAYER_RADIUS } from './constants.ts'
import type { Character } from './entities/Character.ts'
import type { Terrain } from './terrain.ts'

export interface BotAction {
  /** Yürüme yönü (-1, 0, 1) */
  dx: number
  /** Silahın baktığı yön */
  aim: number
  /** Doluysa bu turda ateş et */
  fire: { aim: number; power: number } | null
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

/**
 * Basit rakip: en yakın düşmanı seçer, birçok (açı, güç) kombinasyonunu gerçek
 * mermi fiziğiyle simüle edip hedefe en yakın düşeni seçer, biraz hata ekleyip ateş eder.
 * Menzil yetmiyorsa kısa süre hedefe doğru yürür.
 */
export class BotBrain {
  private elapsed = 0
  private walked = 0
  private walkTimer = 0
  private plan: Plan | null = null
  /** Simülasyonda mermiyi durduran rakipler (update'te güncellenir). */
  private targets: Character[] = []

  /** Her yeni sırada çağrılır. */
  reset() {
    this.elapsed = 0
    this.walked = 0
    this.walkTimer = 0
    this.plan = null
  }

  update(dt: number, me: Character, enemies: Character[], terrain: Terrain): BotAction {
    this.elapsed += dt
    const target = nearest(me, enemies)
    // simülasyonda sadece hedefi dikkate al: her rakibi test etmek 10 botlu oyunda tick'i uzatıyordu
    this.targets = target ? [target] : []
    if (!target) return { dx: 0, aim: me.aim, fire: null }

    const toward = Math.atan2(target.y - me.y, target.x - me.x)
    if (this.elapsed < THINK_TIME) return { dx: 0, aim: toward, fire: null }

    const plan = (this.plan ??= this.search(me, target, terrain))
    if (plan.miss <= BLAST_RADIUS * 0.8 || this.walked >= MAX_WALK) {
      return {
        dx: 0,
        aim: plan.aim,
        fire: {
          aim: plan.aim + gaussian() * AIM_NOISE,
          power: Math.max(0, Math.min(1, plan.power + gaussian() * POWER_NOISE)),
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
    return { dx: Math.sign(target.x - me.x) || 1, aim: plan.aim, fire: null }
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
    const projectile = me.makeProjectile(aim, power, 'sim')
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
