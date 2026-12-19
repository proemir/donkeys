import { useCallback, useEffect, useRef } from 'react'
import type { MapInfo, PlayerId, ServerMessage, WorldState } from '@donkeys/shared'
import { Game } from './game/Game.ts'
import type { ShotMode } from './game/ShotMode.ts'
import type { GameClient } from './net/GameClient.ts'
import type { VirtualKey } from './game/InputController.ts'
import { isTouchDevice } from './mobile/isTouchDevice.ts'
import TouchControls from './mobile/TouchControls.tsx'

/** Mobil (dokunmatik) istemci: aynı oyun, üstüne ekran tuşları. */
const TOUCH = isTouchDevice()

interface Props {
  client: GameClient
  playerId: PlayerId
  initialState: WorldState
  initialMap: MapInfo
  shotMode: ShotMode
  /**
   * 'joined' ile oyunun başlaması arasında gelen mesajları verir (çukur olayları kaçmasın).
   * Çağrıldıktan sonra mesajlar doğrudan oyuna gider.
   */
  takePending: () => ServerMessage[]
  /** Esc'ye basılınca çağrılır (menüye dön). */
  onExit: () => void
}

/**
 * <canvas>'ı bağlar, oyunu başlatır/durdurur. Oyun mantığı game/ klasöründe.
 * Dokunmatik cihazda ekran tuşlarını (mobile/) da gösterir; oyun kodu masaüstüyle ortak.
 */
export default function GameCanvas({
  client,
  playerId,
  initialState,
  initialMap,
  shotMode,
  takePending,
  onExit,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<Game | null>(null)

  useEffect(() => {
    const game = new Game(canvasRef.current!, client, playerId, initialState, initialMap, shotMode, TOUCH)
    gameRef.current = game
    for (const msg of takePending()) game.apply(msg)
    game.start()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onExit()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      game.stop()
      gameRef.current = null
    }
  }, [client, playerId, initialState, initialMap, shotMode, takePending, onExit])

  const onKey = useCallback((key: VirtualKey, down: boolean) => gameRef.current?.setVirtualKey(key, down), [])
  const onEndTurn = useCallback(() => gameRef.current?.endTurn(), [])
  const canEndTurn = useCallback(() => gameRef.current?.canEndTurn() ?? false, [])

  return (
    <>
      <canvas
        ref={canvasRef}
        className="game"
        // mobilde uzun basınca açılan menü atışı bozmasın
        onContextMenu={TOUCH ? (e) => e.preventDefault() : undefined}
      />
      {TOUCH && <TouchControls onKey={onKey} onEndTurn={onEndTurn} canEndTurn={canEndTurn} onExit={onExit} />}
    </>
  )
}
