import { useEffect, useRef } from 'react'
import type { Crater, PlayerId, WorldState } from '@donkeys/shared'
import { Game } from './game/Game.ts'
import type { GameClient } from './net/GameClient.ts'

interface Props {
  client: GameClient
  playerId: PlayerId
  initialState: WorldState
  initialCraters: Crater[]
}

/** <canvas>'ı bağlar, oyunu başlatır/durdurur. Oyun mantığı game/ klasöründe. */
export default function GameCanvas({ client, playerId, initialState, initialCraters }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const game = new Game(canvasRef.current!, client, playerId, initialState, initialCraters)
    game.start()
    return () => game.stop()
  }, [client, playerId, initialState, initialCraters])

  return <canvas ref={canvasRef} className="game" />
}
