import { useEffect, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import type { VirtualKey } from '../game/InputController.ts'

interface Props {
  /** Yön/zıplama tuşu basıldı ya da bırakıldı. */
  onKey: (key: VirtualKey, down: boolean) => void
  onEndTurn: () => void
  /** Sırayı bitirmek şu an mümkün mü (buton sadece o zaman görünür). */
  canEndTurn: () => boolean
  onExit: () => void
}

/**
 * Mobil ekran tuşları: solda ◀ ▶, sağda zıplama, üstte tam ekran / sırayı bitir / menü.
 * Nişan ve atış tuşlarla değil, oyun alanına dokunarak yapılır (InputController).
 * Dikey tutulunca "yatay çevir" uyarısı gösterir.
 */
export default function TouchControls({ onKey, onEndTurn, canEndTurn, onExit }: Props) {
  const endTurnVisible = usePolled(canEndTurn)
  return (
    <div className="touch-controls">
      <div className="touch-top">
        {document.fullscreenEnabled && (
          <button type="button" className="touch-small" onClick={() => void toggleFullscreen()}>
            Tam ekran
          </button>
        )}
        {endTurnVisible && (
          <button type="button" className="touch-small accent" onClick={onEndTurn}>
            Sırayı bitir
          </button>
        )}
        <button type="button" className="touch-small" onClick={onExit}>
          Menü
        </button>
      </div>
      <div className="touch-pad left">
        <HoldButton label="Sola" onChange={(down) => onKey('left', down)}>
          ◀
        </HoldButton>
        <HoldButton label="Sağa" onChange={(down) => onKey('right', down)}>
          ▶
        </HoldButton>
      </div>
      <div className="touch-pad right">
        <HoldButton label="Zıpla" onChange={(down) => onKey('jump', down)}>
          ▲
        </HoldButton>
      </div>
      <div className="rotate-hint">Oynamak için telefonu yatay çevir</div>
    </div>
  )
}

/** Basılı tutulduğu sürece "basılı" olan tuş. Parmak tuştan kayıp gitse de bırakılana kadar basılı sayılır. */
function HoldButton({
  label,
  onChange,
  children,
}: {
  label: string
  onChange: (down: boolean) => void
  children: ReactNode
}) {
  const down = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    onChange(true)
  }
  const up = () => onChange(false)
  return (
    <button
      type="button"
      className="touch-btn"
      aria-label={label}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  )
}

/** Oyun durumu React dışında (Game sınıfında): değeri kısa aralıklarla okur. */
function usePolled(read: () => boolean): boolean {
  const [value, setValue] = useState(false)
  useEffect(() => {
    const id = setInterval(() => setValue(read()), 150)
    return () => clearInterval(id)
  }, [read])
  return value
}

/** Tam ekrana geçer ve destekleniyorsa (Android Chrome) ekranı yataya kilitler. iPhone Safari desteklemez. */
async function toggleFullscreen() {
  if (document.fullscreenElement) {
    await document.exitFullscreen().catch(() => {})
    return
  }
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }
    await orientation.lock?.('landscape')
  } catch {
    // desteklenmiyorsa normal ekranda devam
  }
}
