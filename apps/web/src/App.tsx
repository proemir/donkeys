import { useEffect, useRef, useState } from 'react'
import type { Crater, PlayerId, WorldState } from '@donkeys/shared'
import GameCanvas from './GameCanvas.tsx'
import type { GameClient } from './net/GameClient.ts'
import { LocalGameClient } from './net/LocalGameClient.ts'
import { loadName, saveName } from './storage.ts'

interface Session {
  playerId: PlayerId
  state: WorldState
  craters: Crater[]
}

export default function App() {
  const [client] = useState<GameClient>(() => new LocalGameClient())
  const [name, setName] = useState(loadName)
  const [session, setSession] = useState<Session | null>(null)
  // Kayıtlı isimle otomatik katılım yalnızca bir kez gönderilsin (StrictMode çift effect'ine karşı).
  const autoJoined = useRef(false)

  useEffect(() => {
    void client.connect()
    const off = client.onMessage((msg) => {
      if (msg.type === 'joined') {
        setSession({ playerId: msg.playerId, state: msg.state, craters: msg.craters })
      }
    })
    const saved = loadName()
    if (saved && !autoJoined.current) {
      autoJoined.current = true
      client.send({ type: 'join', name: saved })
    }
    return () => {
      off()
      client.close()
    }
  }, [client])

  if (session) {
    return (
      <GameCanvas
        client={client}
        playerId={session.playerId}
        initialState={session.state}
        initialCraters={session.craters}
      />
    )
  }

  return (
    <main className="screen">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          saveName(name)
          client.send({ type: 'join', name })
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
