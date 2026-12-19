import { useEffect, useRef } from 'react'
import type { MapInfo, PlayerId, WorldState } from '@donkeys/shared'
import { Game } from './game/Game.ts'
import type { ShotMode } from './game/ShotMode.ts'
import type { GameClient } from './net/GameClient.ts'

interface Props {
  client: GameClient
  playerId: PlayerId
  initialState: WorldState
  initialMap: MapInfo
  shotMode: ShotMode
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
  onExit,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const game = new Game(canvasRef.current!, client, playerId, initialState, initialMap, shotMode)
    game.start()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onExit()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      game.stop()
    }
  }, [client, playerId, initialState, initialMap, shotMode, onExit])

  return <canvas ref={canvasRef} className="game" />
}
