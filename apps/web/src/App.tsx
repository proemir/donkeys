import { useCallback, useEffect, useRef, useState } from 'react'
import type { MapInfo, PlayerId, WorldState } from '@donkeys/shared'
import GameCanvas from './GameCanvas.tsx'
import { SHOT_MODES, type ShotMode } from './game/ShotMode.ts'
import type { GameClient } from './net/GameClient.ts'
import { LocalGameClient } from './net/LocalGameClient.ts'
import { loadName, loadShotMode, saveName, saveShotMode } from './storage.ts'

interface Session {
  playerId: PlayerId
  state: WorldState
  map: MapInfo
}

export default function App() {
  const [client] = useState<GameClient>(() => new LocalGameClient())
  const [name, setName] = useState(loadName)
  const [shotMode, setShotMode] = useState<ShotMode>(loadShotMode)
  const [session, setSession] = useState<Session | null>(null)
  // Kayıtlı isimle otomatik katılım yalnızca bir kez gönderilsin (StrictMode çift effect'ine karşı).
  const autoJoined = useRef(false)

  useEffect(() => {
    void client.connect()
    const off = client.onMessage((msg) => {
      if (msg.type === 'joined') {
        setSession({ playerId: msg.playerId, state: msg.state, map: msg.map })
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

  // Oyundan menüye dön: karakter dünyadan kaldırılır, isim/mod seçimi tekrar görünür.
  const exitToMenu = useCallback(() => {
    client.send({ type: 'leave' })
    setSession(null)
  }, [client])

  const chooseMode = (mode: ShotMode) => {
    setShotMode(mode)
    saveShotMode(mode)
  }

  if (session) {
    return (
      <GameCanvas
        client={client}
        playerId={session.playerId}
        initialState={session.state}
        initialMap={session.map}
        shotMode={shotMode}
        onExit={exitToMenu}
      />
    )
  }

  return (
    <main className="screen">
      <form
        className="menu"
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
        <div className="modes" role="group" aria-label="Atış modu">
          {SHOT_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={shotMode === m.id}
              onClick={() => chooseMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="hint">{SHOT_MODES.find((m) => m.id === shotMode)?.hint}</p>
      </form>
    </main>
  )
}
