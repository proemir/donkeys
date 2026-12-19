import { useEffect, useState } from 'react'
import type { PlayerId, WorldState } from '@donkeys/shared'
import GameCanvas from './GameCanvas.tsx'
import type { GameClient } from './net/GameClient.ts'
import { LocalGameClient } from './net/LocalGameClient.ts'

interface Session {
  playerId: PlayerId
  state: WorldState
}

export default function App() {
  const [client] = useState<GameClient>(() => new LocalGameClient())
  const [name, setName] = useState('')
  const [session, setSession] = useState<Session | null>(null)

  useEffect(() => {
    void client.connect()
    const off = client.onMessage((msg) => {
      if (msg.type === 'joined') setSession({ playerId: msg.playerId, state: msg.state })
    })
    return () => {
      off()
      client.close()
    }
  }, [client])

  if (session) {
    return <GameCanvas client={client} playerId={session.playerId} initialState={session.state} />
  }

  return (
    <main className="screen">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) client.send({ type: 'join', name })
        }}
      >
        <input
          autoFocus
          maxLength={16}
          placeholder="İsmin"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </form>
    </main>
  )
}
