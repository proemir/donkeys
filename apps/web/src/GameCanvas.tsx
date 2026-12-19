import { useEffect, useRef } from 'react'
import type { MapInfo, PlayerId, WorldState } from '@donkeys/shared'
import { Game } from './game/Game.ts'
import type { GameClient } from './net/GameClient.ts'

interface Props {
  client: GameClient
  playerId: PlayerId
  initialState: WorldState
  initialMap: MapInfo
}

/** <canvas>'ı bağlar, oyunu başlatır/durdurur. Oyun mantığı game/ klasöründe. */
export default function GameCanvas({ client, playerId, initialState, initialMap }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const game = new Game(canvasRef.current!, client, playerId, initialState, initialMap)
    game.start()
    return () => game.stop()
  }, [client, playerId, initialState, initialMap])

  return <canvas ref={canvasRef} className="game" />
}
