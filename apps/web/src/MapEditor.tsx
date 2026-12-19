import { useEffect, useRef, useState } from 'react'
import {
  decodeMask,
  encodeMask,
  MAX_SPAWNS,
  PLAYER_RADIUS,
  Terrain,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type CustomMap,
} from '@donkeys/shared'

type Tool = 'ground' | 'erase' | 'spawn'
type Point = { x: number; y: number }

const TOOLS: { id: Tool; label: string }[] = [
  { id: 'ground', label: 'Toprak' },
  { id: 'erase', label: 'Silgi' },
  { id: 'spawn', label: 'Doğma noktası' },
]

const BRUSHES = [
  { r: 8, label: 'İnce' },
  { r: 20, label: 'Orta' },
  { r: 45, label: 'Kalın' },
]

// Oyundaki zemin renkleriyle aynı (TerrainRenderer)
const BODY = [88, 88, 92]
const SURFACE = [124, 124, 130]
const SPAWN_COLOR = '#a77bf3'
/** Doğma noktasına bu kadar yakın tıklanırsa nokta silinir. */
const SPAWN_PICK_RADIUS = 18

const randomMask = () => new Terrain(Math.floor(Math.random() * 2 ** 32)).toMask()

interface Props {
  initial: CustomMap | null
  onSave: (map: CustomMap) => void
  onCancel: () => void
}

/**
 * Oda kurmadan önce harita çizme ekranı: toprak ekle/sil, oyuncuların doğacağı noktaları seç.
 * Maske dünya çözünürlüğünde (WORLD_WIDTH × WORLD_HEIGHT) tutulur, oyunda birebir kullanılır.
 */
export default function MapEditor({ initial, onSave, onCancel }: Props) {
  const [tool, setTool] = useState<Tool>('ground')
  const [brush, setBrush] = useState(BRUSHES[1].r)
  const [spawns, setSpawns] = useState<Point[]>(() => initial?.spawns ?? [])

  const terrainCanvas = useRef<HTMLCanvasElement>(null)
  const overlayCanvas = useRef<HTMLCanvasElement>(null)
  const [initialMask] = useState(() => (initial && decodeMask(initial.mask)) || randomMask())
  const mask = useRef<Uint8Array>(initialMask)

  const dirty = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const frame = useRef(0)
  const drawing = useRef<Point | null>(null)
  const cursor = useRef<Point | null>(null)

  /** Maskenin bir bölgesini zemin canvas'ına boyar. */
  const paint = (left: number, top: number, right: number, bottom: number) => {
    const ctx = terrainCanvas.current?.getContext('2d')
    if (!ctx) return
    const x0 = Math.max(0, Math.floor(left))
    const y0 = Math.max(0, Math.floor(top))
    const x1 = Math.min(WORLD_WIDTH, Math.ceil(right))
    const y1 = Math.min(WORLD_HEIGHT, Math.ceil(bottom))
    const w = x1 - x0
    const h = y1 - y0
    if (w <= 0 || h <= 0) return
    const cells = mask.current
    const img = ctx.createImageData(w, h)
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (cells[y * WORLD_WIDTH + x] !== 1) continue
        const color = y >= 4 && cells[(y - 4) * WORLD_WIDTH + x] !== 1 ? SURFACE : BODY
        const i = ((y - y0) * w + (x - x0)) * 4
        img.data[i] = color[0]
        img.data[i + 1] = color[1]
        img.data[i + 2] = color[2]
        img.data[i + 3] = 255
      }
    }
    ctx.putImageData(img, x0, y0)
  }

  const paintAll = () => paint(0, 0, WORLD_WIDTH, WORLD_HEIGHT)

  // İlk boyama
  useEffect(() => {
    paintAll()
    return () => cancelAnimationFrame(frame.current)
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Doğma noktaları ve fırça imleci: her değişimde baştan çizilir (birkaç daire, ucuz). */
  const drawOverlay = () => {
    const ctx = overlayCanvas.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT)
    ctx.font = 'bold 13px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    spawns.forEach((p, i) => {
      ctx.beginPath()
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 2, 0, Math.PI * 2)
      ctx.fillStyle = SPAWN_COLOR
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#fff'
      ctx.fillText(String(i + 1), p.x, p.y + 1)
    })
    const c = cursor.current
    if (c && tool !== 'spawn') {
      ctx.beginPath()
      ctx.arc(c.x, c.y, brush, 0, Math.PI * 2)
      ctx.strokeStyle = tool === 'ground' ? 'rgba(255,255,255,0.6)' : 'rgba(229,115,106,0.8)'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }

  // Bekleyen animasyon karesi eski render'ın kapanışını değil, güncel çizimi çağırsın.
  const drawOverlayRef = useRef(drawOverlay)
  useEffect(() => {
    drawOverlayRef.current = drawOverlay
    drawOverlay()
  })

  const scheduleRepaint = () => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      const d = dirty.current
      dirty.current = null
      if (d) paint(d.x0 - 5, d.y0 - 5, d.x1 + 5, d.y1 + 5) // yüzey şeridi komşuları da etkiler
      drawOverlayRef.current()
    })
  }

  /** (cx, cy) merkezli fırça dairesini maskeye basar. */
  const stamp = (cx: number, cy: number) => {
    const value = tool === 'ground' ? 1 : 0
    const r = brush
    const r2 = r * r
    const x0 = Math.max(0, Math.floor(cx - r))
    const x1 = Math.min(WORLD_WIDTH - 1, Math.ceil(cx + r))
    const y0 = Math.max(0, Math.floor(cy - r))
    const y1 = Math.min(WORLD_HEIGHT - 1, Math.ceil(cy + r))
    const cells = mask.current
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx
        const dy = y + 0.5 - cy
        if (dx * dx + dy * dy <= r2) cells[y * WORLD_WIDTH + x] = value
      }
    }
    const d = dirty.current
    dirty.current = d
      ? { x0: Math.min(d.x0, x0), y0: Math.min(d.y0, y0), x1: Math.max(d.x1, x1 + 1), y1: Math.max(d.y1, y1 + 1) }
      : { x0, y0, x1: x1 + 1, y1: y1 + 1 }
  }

  /** İki nokta arasını boşluksuz doldurur (hızlı fare hareketinde kesik çizgi olmasın). */
  const strokeTo = (from: Point, to: Point) => {
    const dist = Math.hypot(to.x - from.x, to.y - from.y)
    const steps = Math.max(1, Math.ceil(dist / Math.max(1, brush / 3)))
    for (let i = 1; i <= steps; i++) {
      stamp(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)
    }
    scheduleRepaint()
  }

  const toWorld = (e: React.PointerEvent): Point => {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.round(((e.clientX - rect.left) / rect.width) * WORLD_WIDTH),
      y: Math.round(((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT),
    }
  }

  const toggleSpawn = (p: Point) => {
    const hit = spawns.findIndex((s) => Math.hypot(s.x - p.x, s.y - p.y) <= SPAWN_PICK_RADIUS)
    if (hit >= 0) setSpawns(spawns.filter((_, i) => i !== hit))
    else if (spawns.length < MAX_SPAWNS) setSpawns([...spawns, p])
  }

  const onPointerDown = (e: React.PointerEvent) => {
    const p = toWorld(e)
    if (tool === 'spawn') return toggleSpawn(p)
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = p
    stamp(p.x, p.y)
    scheduleRepaint()
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const p = toWorld(e)
    cursor.current = p
    if (drawing.current) {
      strokeTo(drawing.current, p)
      drawing.current = p
    } else {
      scheduleRepaint()
    }
  }

  const stopDrawing = () => {
    drawing.current = null
  }

  const fillWith = (cells: Uint8Array) => {
    mask.current = cells
    paintAll()
  }

  const save = () => onSave({ mask: encodeMask(mask.current), spawns })

  return (
    <main className="editor">
      <div className="editor-bar">
        <div className="modes" role="group" aria-label="Araç">
          {TOOLS.map((t) => (
            <button key={t.id} type="button" aria-pressed={tool === t.id} onClick={() => setTool(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        {tool !== 'spawn' && (
          <div className="modes" role="group" aria-label="Fırça boyutu">
            {BRUSHES.map((b) => (
              <button key={b.r} type="button" aria-pressed={brush === b.r} onClick={() => setBrush(b.r)}>
                {b.label}
              </button>
            ))}
          </div>
        )}
        <div className="modes">
          <button type="button" onClick={() => fillWith(randomMask())}>
            Rastgele zemin
          </button>
          <button type="button" onClick={() => fillWith(new Uint8Array(WORLD_WIDTH * WORLD_HEIGHT))}>
            Temizle
          </button>
          <button type="button" onClick={() => setSpawns([])} disabled={spawns.length === 0}>
            Noktaları sil
          </button>
        </div>
      </div>

      <div className="editor-canvas">
        <canvas ref={terrainCanvas} width={WORLD_WIDTH} height={WORLD_HEIGHT} />
        <canvas
          ref={overlayCanvas}
          width={WORLD_WIDTH}
          height={WORLD_HEIGHT}
          className={tool === 'spawn' ? 'spawn-tool' : undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={stopDrawing}
          onPointerCancel={stopDrawing}
          onPointerLeave={() => {
            cursor.current = null
            scheduleRepaint()
          }}
        />
      </div>

      <div className="editor-bar">
        <p className="hint editor-hint">
          {tool === 'spawn'
            ? `Tıkla: doğma noktası ekle, noktaya tıkla: kaldır. ${spawns.length}/${MAX_SPAWNS} nokta.`
            : `Basılı tutup çiz. Doğma noktası: ${spawns.length}/${MAX_SPAWNS}${spawns.length === 0 ? ' (yoksa rastgele yerde doğulur)' : ''}.`}
        </p>
        <div className="modes">
          <button type="button" onClick={onCancel}>
            Vazgeç
          </button>
          <button type="button" className="start" onClick={save}>
            Kaydet
          </button>
        </div>
      </div>
    </main>
  )
}
