import { useEffect, useRef } from 'react'
import type { MapInfo, PlayerId, ServerMessage, WorldState } from '@donkeys/shared'
import { Game } from './game/Game.ts'
import type { ShotMode } from './game/ShotMode.ts'
import type { GameClient } from './net/GameClient.ts'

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

/** <canvas>'ı bağlar, oyunu başlatır/durdurur. Oyun mantığı game/ klasöründe. */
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

  useEffect(() => {
    const game = new Game(canvasRef.current!, client, playerId, initialState, initialMap, shotMode)
    for (const msg of takePending()) game.apply(msg)
    game.start()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onExit()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      game.stop()
    }
  }, [client, playerId, initialState, initialMap, shotMode, takePending, onExit])

  return <canvas ref={canvasRef} className="game" />
}
