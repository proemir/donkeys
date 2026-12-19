import { useEffect, useRef } from 'react'
import {
  GROUND_HEIGHT,
  GROUND_Y,
  PLAYER_RADIUS,
  PROJECTILE_RADIUS,
  chargeRatio,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type PlayerId,
  type WorldState,
} from '@donkeys/shared'
import type { GameClient } from './net/GameClient.ts'

interface Props {
  client: GameClient
  playerId: PlayerId
  initialState: WorldState
}

const GUN_LENGTH = 36
const GUN_WIDTH = 10

export default function GameCanvas({ client, playerId, initialState }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!

    let state = initialState
    const keys = new Set<string>()
    const mouse = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 } // dünya koordinatı
    // Ekran (CSS px) -> dünya dönüşümü
    const view = { scale: 1, offsetX: 0, offsetY: 0 }
    // Sol tık basılı tutulmaya başlandığı an (ms), basılı değilse null
    let chargeStart: number | null = null

    const findMe = () => state.players.find((p) => p.id === playerId)
    const currentAim = () => {
      const me = findMe()
      return me ? Math.atan2(mouse.y - me.y, mouse.x - me.x) : 0
    }

    const offMessage = client.onMessage((msg) => {
      if (msg.type === 'state') state = msg.state
    })

    const onKeyDown = (e: KeyboardEvent) => {
      keys.add(e.code)
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
    }
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code)
    const onBlur = () => {
      keys.clear()
      chargeStart = null // pencere odağı kaybolursa atış iptal
    }
    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 0) chargeStart = performance.now()
    }
    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0 || chargeStart === null) return
      const charge = (performance.now() - chargeStart) / 1000
      chargeStart = null
      client.send({ type: 'fire', aim: currentAim(), charge })
    }
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      mouse.x = (e.clientX - rect.left - view.offsetX) / view.scale
      mouse.y = (e.clientY - rect.top - view.offsetY) / view.scale
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)

    const axis = (neg: string[], pos: string[]) =>
      (pos.some((k) => keys.has(k)) ? 1 : 0) - (neg.some((k) => keys.has(k)) ? 1 : 0)

    let raf = 0
    const frame = () => {
      // Canvas'ı pencereye uydur (retina için dpr ile)
      const dpr = window.devicePixelRatio || 1
      const cssW = canvas.clientWidth
      const cssH = canvas.clientHeight
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr)
        canvas.height = Math.round(cssH * dpr)
      }
      view.scale = Math.min(cssW / WORLD_WIDTH, cssH / WORLD_HEIGHT)
      view.offsetX = (cssW - WORLD_WIDTH * view.scale) / 2
      view.offsetY = (cssH - WORLD_HEIGHT * view.scale) / 2

      // Girdiyi sunucuya gönder
      if (findMe()) {
        client.send({
          type: 'input',
          dx: axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']),
          jump: ['KeyW', 'ArrowUp', 'Space'].some((k) => keys.has(k)),
          aim: currentAim(),
        })
      }

      // Çiz
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#0b0b0b'
      ctx.fillRect(0, 0, cssW, cssH)
      ctx.translate(view.offsetX, view.offsetY)
      ctx.scale(view.scale, view.scale)

      ctx.fillStyle = '#181818'
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)

      // zemin
      ctx.fillStyle = '#6b4423'
      ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, GROUND_HEIGHT)
      ctx.fillStyle = '#85572c'
      ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 6)

      ctx.strokeStyle = '#333'
      ctx.lineWidth = 2
      ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)

      // mermiler
      ctx.fillStyle = '#f2c14e'
      for (const b of state.projectiles) {
        ctx.beginPath()
        ctx.arc(b.x, b.y, PROJECTILE_RADIUS, 0, Math.PI * 2)
        ctx.fill()
      }

      for (const p of state.players) {
        // silah (dikdörtgen), karakterin kenarından başlar
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.aim)
        ctx.fillStyle = '#bbb'
        ctx.fillRect(PLAYER_RADIUS - 4, -GUN_WIDTH / 2, GUN_LENGTH, GUN_WIDTH)
        ctx.restore()

        // karakter (top)
        ctx.beginPath()
        ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2)
        ctx.fillStyle = '#fff'
        ctx.fill()

        // isim
        ctx.fillStyle = '#ddd'
        ctx.font = '14px system-ui, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(p.name, p.x, p.y - PLAYER_RADIUS - 8)

        // şarj göstergesi (sadece kendi karakterin)
        if (p.id === playerId && chargeStart !== null) {
          const ratio = chargeRatio((performance.now() - chargeStart) / 1000)
          const w = 44
          const x = p.x - w / 2
          const y = p.y - PLAYER_RADIUS - 30
          ctx.fillStyle = '#333'
          ctx.fillRect(x, y, w, 6)
          ctx.fillStyle = '#f2c14e'
          ctx.fillRect(x, y, w * ratio, 6)
        }
      }

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      offMessage()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
    }
  }, [client, playerId, initialState])

  return <canvas ref={canvasRef} className="game" />
}
