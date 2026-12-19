import {
  WORLD_HEIGHT,
  WORLD_WIDTH,
  chargeRatio,
  distanceToPower,
  type MapInfo,
  type PlayerId,
  type ServerMessage,
  type WorldState,
} from '@donkeys/shared'
import type { GameClient } from '../net/GameClient.ts'
import { InputController, type VirtualKey } from './InputController.ts'
import type { ShotMode } from './ShotMode.ts'
import { drawSkillBar, layoutSkillBar, skillAt, type Skill, type SkillChip } from './render/SkillBar.ts'
import { View } from './View.ts'
import { CharacterRenderer } from './render/CharacterRenderer.ts'
import { ChargeBar } from './render/ChargeBar.ts'
import { BeamRenderer } from './render/BeamRenderer.ts'
import { ExplosionRenderer } from './render/ExplosionRenderer.ts'
import { ProjectileRenderer } from './render/ProjectileRenderer.ts'
import { TerrainRenderer } from './render/TerrainRenderer.ts'

/**
 * Oyun döngüsü: sunucudan gelen durumu çizer, girdiyi sunucuya gönderir.
 * Parçalar: View (ölçek), InputController (girdi), *Renderer (çizim).
 */
export class Game {
  private state: WorldState
  private readonly ctx: CanvasRenderingContext2D
  private readonly view: View
  private readonly input: InputController
  private terrain: TerrainRenderer
  private readonly characters = new CharacterRenderer()
  private readonly projectiles = new ProjectileRenderer()
  private readonly chargeBar = new ChargeBar()
  private readonly explosions = new ExplosionRenderer()
  private readonly beams = new BeamRenderer()
  /** Seçili skill: 1 = silah, 2 = uzak zıplama, 3 = kazma, 4 = kamehameha, 5 = parçalanan mermi. Her sıra başında silaha döner. */
  private skill: Skill = 'weapon'
  /** Son karede çizilen skill kutuları (tıklama/dokunma testi için); çubuk görünmüyorsa boş. */
  private skillChips: SkillChip[] = []
  private wasMyTurn = false
  /** Mayhem'de sunucudan gelen performans ölçümü; yoksa null. */
  private stats: Extract<ServerMessage, { type: 'stats' }> | null = null
  private fps = 0
  private lastFrame = performance.now()
  private raf = 0
  private offMessage: (() => void) | null = null

  private readonly client: GameClient
  private readonly playerId: PlayerId
  private readonly shotMode: ShotMode
  /** Dokunmatik istemci (mobil): büyük skill çubuğu, klavye ipuçları yok. */
  private readonly touch: boolean

  constructor(
    canvas: HTMLCanvasElement,
    client: GameClient,
    playerId: PlayerId,
    initialState: WorldState,
    initialMap: MapInfo,
    shotMode: ShotMode,
    touch = false,
  ) {
    this.touch = touch
    this.client = client
    this.playerId = playerId
    this.shotMode = shotMode
    this.state = initialState
    this.ctx = canvas.getContext('2d')!
    this.view = new View(canvas)
    this.input = new InputController(canvas, this.view, shotMode, (held) => {
      const aim = this.aim()
      const power = this.power(held)
      if (this.skill === 'dig') return // kazma basılı tutulunca frame() içinde gönderilir
      // uçan parçalanan mermin varsa tık onu böler (hangi skill seçili olursa olsun)
      if (this.state.projectiles.some((p) => p.owner === this.playerId && p.kind === 'cluster')) {
        client.send({ type: 'split' })
      } else if (this.skill === 'cluster') client.send({ type: 'cluster', aim, power })
      else if (this.skill === 'beam') client.send({ type: 'beam', aim })
      else client.send(this.skill === 'leap' ? { type: 'leap', aim, power } : { type: 'fire', aim, power })
    })
    this.input.onTap = (x, y) => {
      const skill = skillAt(this.skillChips, x, y)
      if (skill) this.skill = skill
      return skill !== null
    }
    this.input.onKeyPress = (code) => {
      if (code === 'Digit1' || code === 'Numpad1') this.skill = 'weapon'
      if (code === 'Digit2' || code === 'Numpad2') this.skill = 'leap'
      if (code === 'Digit3' || code === 'Numpad3') this.skill = 'dig'
      if (code === 'Digit4' || code === 'Numpad4') this.skill = 'beam'
      if (code === 'Digit5' || code === 'Numpad5') this.skill = 'cluster'
      // mayhem izleme: +/- ya da ] / [ ile oyun hızı (1x…5x)
      if (code === 'Equal' || code === 'NumpadAdd' || code === 'BracketRight') this.changeSpeed(1)
      if (code === 'Minus' || code === 'NumpadSubtract' || code === 'BracketLeft') this.changeSpeed(-1)
      if (code === 'Enter' || code === 'NumpadEnter') this.endTurn()
    }
    this.terrain = new TerrainRenderer(initialMap)
  }

  start() {
    this.input.attach()
    this.offMessage = this.client.onMessage(this.apply)
    this.raf = requestAnimationFrame(this.frame)
  }

  /** Sunucudan gelen mesajı işler. Oyun başlamadan önce gelenler de buradan geçirilir. */
  apply = (msg: ServerMessage) => {
    if (msg.type === 'state') this.state = msg.state
    if (msg.type === 'stats') this.stats = msg
    if (msg.type === 'crater') {
      this.terrain.applyCrater(msg)
      if (msg.len !== undefined && msg.a !== undefined) this.beams.add(msg.x, msg.y, msg.a, msg.len, msg.r)
      else if (msg.blast) this.explosions.add(msg.x, msg.y) // kazmada patlama efekti yok
    }
    if (msg.type === 'round') {
      // yeni tur: yeni harita ve herkes yeniden doğdu
      this.terrain = new TerrainRenderer(msg.map)
      this.explosions.clear()
      this.beams.clear()
      this.state = msg.state
    }
  }

  stop() {
    cancelAnimationFrame(this.raf)
    this.offMessage?.()
    this.input.detach()
  }

  /** Dokunmatik yön/zıplama tuşu. */
  setVirtualKey(key: VirtualKey, down: boolean) {
    this.input.setVirtual(key, down)
  }

  /** Atışını yaptıysan kalan süreyi beklemeden sırayı bitir (sunucu da doğrular). */
  endTurn() {
    if (this.canEndTurn()) this.client.send({ type: 'endTurn' })
  }

  canEndTurn(): boolean {
    const { turn } = this.state
    return turn.phase === 'active' && turn.currentId === this.playerId && turn.shotUsed
  }

  /** Mayhem izlerken oyun hızını değiştirir (1x…5x). */
  changeSpeed(delta: number) {
    if (this.stats) this.client.send({ type: 'speed', value: this.stats.speed + delta })
  }

  private me() {
    return this.state.players.find((p) => p.id === this.playerId)
  }

  /** Mouse'a doğru nişan açısı. */
  private aim(): number {
    const me = this.me()
    return me ? Math.atan2(this.input.mouse.y - me.y, this.input.mouse.x - me.x) : 0
  }

  /** Mouse'un karakterden uzaklığı (dünya pikseli). */
  private mouseDistance(): number {
    const me = this.me()
    return me ? Math.hypot(this.input.mouse.x - me.x, this.input.mouse.y - me.y) : 0
  }

  /** Atış gücü (0..1): moda göre basılı tutma süresinden ya da mouse mesafesinden. */
  private power(heldSeconds: number): number {
    return this.shotMode === 'distance'
      ? distanceToPower(this.mouseDistance())
      : chargeRatio(heldSeconds)
  }

  private frame = () => {
    const now = performance.now()
    this.fps = this.fps * 0.9 + (1000 / Math.max(1, now - this.lastFrame)) * 0.1
    this.lastFrame = now
    this.view.update()

    if (this.me()) {
      this.client.send({
        type: 'input',
        dx: this.input.moveX,
        jump: this.input.jump,
        aim: this.aim(),
      })
    }

    // kazma: tık basılı tutulduğu sürece her karede istek gider, sunucu hızı ve hakkı sınırlar
    if (this.skill === 'dig' && this.input.pointerHeld && this.me()) {
      this.client.send({ type: 'dig', aim: this.aim() })
    }

    this.draw()
    this.raf = requestAnimationFrame(this.frame)
  }

  /** Üst ortada: kimin sırası, kalan süre, kazanan. */
  private drawTurnBanner(ctx: CanvasRenderingContext2D, myHp: number) {
    const { turn, players } = this.state
    const nameOf = (id: PlayerId | null) => players.find((p) => p.id === id)?.name ?? '?'
    const seconds = Math.ceil(turn.timeLeft)
    let text = ''
    let color = '#ddd'
    switch (turn.phase) {
      case 'waiting':
        text = 'Rakip bekleniyor... (serbest atış)'
        color = '#999'
        break
      case 'active':
        text =
          turn.currentId === this.playerId
            ? `Senin sıran · ${seconds}`
            : `Sıra: ${nameOf(turn.currentId)} · ${seconds}`
        color = turn.currentId === this.playerId ? '#a77bf3' : '#ddd'
        if (seconds <= 5) color = '#e5736a'
        if (turn.currentId === this.playerId && turn.shotUsed && !this.touch) text += '  ·  Enter: sırayı bitir'
        break
      case 'resolving':
        text = `Sıra: ${nameOf(turn.currentId)}`
        color = '#999'
        break
      case 'over':
        text =
          turn.winnerId === null
            ? 'Berabere'
            : turn.winnerId === this.playerId
              ? 'Kazandın!'
              : `${nameOf(turn.winnerId)} kazandı`
        color = '#a77bf3'
        break
    }
    ctx.textAlign = 'center'
    ctx.font = '18px system-ui, sans-serif'
    ctx.fillStyle = color
    ctx.fillText(text, WORLD_WIDTH / 2, 32)

    if (myHp <= 0 && turn.phase !== 'over') {
      ctx.fillStyle = '#888'
      ctx.font = '14px system-ui, sans-serif'
      ctx.fillText('Elendin. Tur bitene kadar izliyorsun.', WORLD_WIDTH / 2, 84)
    }
  }

  private draw() {
    const ctx = this.ctx
    this.view.begin(ctx)

    ctx.fillStyle = '#181818'
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
    this.terrain.draw(ctx)
    ctx.strokeStyle = '#333'
    ctx.lineWidth = 2
    ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)

    this.projectiles.draw(ctx, this.state.projectiles)
    this.explosions.draw(ctx)
    this.beams.draw(ctx)

    const charge = this.input.chargeSeconds
    const me = this.me()
    const { turn } = this.state
    const myTurn = turn.phase === 'waiting' || (turn.phase === 'active' && turn.currentId === this.playerId)
    for (const p of this.state.players) {
      this.characters.draw(ctx, p, turn.phase === 'active' && turn.currentId === p.id)
      if (p.id !== this.playerId || p.hp <= 0 || !myTurn) continue
      // güç göstergesi sadece kendi karakterinde ve sıra sendeyken: şarj modunda tık
      // basılıyken, mesafe modunda hep (mouse'u yaklaştırıp uzaklaştırdıkça değişir)
      if (this.skill === 'dig' || this.skill === 'beam') continue // güç ayarı yok
      // silah atıştan sonra kullanılamaz; uzak zıplama yerdeyken ve hakkı varken kullanılabilir
      if ((this.skill === 'weapon' || this.skill === 'cluster') && turn.shotUsed) continue
      if (this.skill === 'leap' && (!p.grounded || (turn.phase === 'active' && turn.leapsLeft <= 0))) continue
      const kind = this.skill === 'leap' ? 'leap' : this.skill === 'cluster' ? 'cluster' : 'shot'
      if (this.shotMode === 'distance') this.chargeBar.draw(ctx, p, this.power(0), kind)
      else if (charge !== null) this.chargeBar.draw(ctx, p, chargeRatio(charge), kind)
    }

    // yeni sıra bana geçince silah seçili başlar
    if (myTurn && !this.wasMyTurn) this.skill = 'weapon'
    this.wasMyTurn = myTurn

    // Skill çubuğu sıra bendeyken (ateş ettikten sonra da, karartılmış) görünür.
    const myTurnOrFired = myTurn || (turn.phase === 'resolving' && turn.currentId === this.playerId)
    if (me && me.hp > 0 && myTurnOrFired) {
      const free = turn.phase === 'waiting'
      const available = {
        // silah havadayken de kullanılır, ama turda tek atış hakkı var
        weapon: myTurn && !turn.shotUsed,
        // uzak zıplama: hakkı olmalı ve yerde olmalı
        leap: myTurn && me.grounded && (free || turn.leapsLeft > 0),
        // kazma: yerde ve hakkı olmalı, atıştan sonra da kullanılabilir
        dig: myTurn && me.grounded && (free || turn.digsLeft > 0),
        // kamehameha: round başına tek hak ve turdaki atış hakkı
        beam: myTurn && !me.beamUsed && !turn.shotUsed,
        // parçalanan mermi: round başına 10 hak ve turdaki atış hakkı
        cluster: myTurn && me.clustersLeft > 0 && !turn.shotUsed,
      }
      const scale = this.touch ? 1.5 : 1
      this.skillChips = layoutSkillBar(turn.digsLeft, me.clustersLeft, scale)
      drawSkillBar(ctx, this.skillChips, this.skill, available, turn.leapsLeft, scale)
    } else {
      this.skillChips = []
    }
    this.drawTurnBanner(ctx, me?.hp ?? 1)

    if (this.stats) {
      const s = this.stats
      ctx.fillStyle = '#7dd3a0'
      ctx.font = '12px ui-monospace, monospace'
      ctx.textAlign = 'left'
      ctx.fillText(`FPS ${Math.round(this.fps)}`, 10, 38)
      ctx.fillText(
        `sunucu tick ort ${s.tickAvgMs.toFixed(2)} ms · maks ${s.tickMaxMs.toFixed(1)} ms`,
        10,
        54,
      )
      ctx.fillText(`${s.players} oyuncu · ${s.projectiles} mermi`, 10, 70)
      ctx.fillStyle = '#ffd93d'
      ctx.fillText(`Oyun hızı ${s.speed}x${this.touch ? '' : '  (+ / - ile değiştir)'}`, 10, 86)
    }

    if (this.touch) return // dokunmatikte klavye ipucu yok, tuşlar ekranda
    ctx.fillStyle = '#666'
    ctx.font = '11px system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(
      `Atış: ${this.shotMode === 'distance' ? 'mesafe' : 'basılı tut'}  ·  1-5: skill  ·  Esc: menü`,
      10,
      18,
    )
  }
}
