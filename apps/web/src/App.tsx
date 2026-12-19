import { useEffect, useState } from 'react'
import type { GameClient } from './net/GameClient.ts'
import { LocalGameClient } from './net/LocalGameClient.ts'

export default function App() {
  const [client] = useState<GameClient>(() => new LocalGameClient())
  const [name, setName] = useState('')
  const [joinedAs, setJoinedAs] = useState<string | null>(null)

  useEffect(() => {
    void client.connect()
    const off = client.onMessage((msg) => {
      if (msg.type === 'joined') {
        const me = msg.state.players.find((p) => p.id === msg.playerId)
        setJoinedAs(me?.name ?? null)
      }
    })
    return () => {
      off()
      client.close()
    }
  }, [client])

  if (joinedAs) {
    return <main className="screen">Hoş geldin, {joinedAs}</main>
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
