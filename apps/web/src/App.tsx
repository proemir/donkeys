import { useCallback, useEffect, useRef, useState } from 'react'
import type { MapInfo, PlayerId, ServerMessage, WorldState } from '@donkeys/shared'
import GameCanvas from './GameCanvas.tsx'
import { SHOT_MODES, type ShotMode } from './game/ShotMode.ts'
import type { GameClient } from './net/GameClient.ts'
import { LocalGameClient } from './net/LocalGameClient.ts'
import { PLAY_MODES, type PlayMode } from './net/PlayMode.ts'
import { SocketGameClient } from './net/SocketGameClient.ts'
import {
  loadName,
  loadPlayMode,
  loadServerUrl,
  loadShotMode,
  saveName,
  savePlayMode,
  saveServerUrl,
  saveShotMode,
} from './storage.ts'

interface Session {
  client: GameClient
  playerId: PlayerId
  state: WorldState
  map: MapInfo
}

export default function App() {
  const [name, setName] = useState(loadName)
  const [shotMode, setShotMode] = useState<ShotMode>(loadShotMode)
  const [playMode, setPlayMode] = useState<PlayMode>(loadPlayMode)
  const [serverUrl, setServerUrl] = useState(loadServerUrl)
  const [session, setSession] = useState<Session | null>(null)
  // Kayıtlı isim varsa açılışta otomatik bağlanılır, o yüzden baştan 'bağlanıyor' başlar.
  const [connecting, setConnecting] = useState(() => loadName() !== '')
  const [error, setError] = useState<string | null>(null)

  const clientRef = useRef<GameClient | null>(null)
  const startingRef = useRef(false)
  // 'joined' ile oyun ekranının açılması arasında gelen olaylar (çukur vb.) kaçmasın diye tutulur.
  const pendingRef = useRef<ServerMessage[]>([])
  const attachedRef = useRef(false)
  // Kayıtlı isimle otomatik katılım yalnızca bir kez (StrictMode çift effect'ine karşı).
  const autoStarted = useRef(false)

  const leaveClient = useCallback(() => {
    clientRef.current?.close()
    clientRef.current = null
    setSession(null)
  }, [])

  /** Seçilen moda göre istemciyi kurar, bağlanır ve oyuna katılır. */
  const start = useCallback(
    async (playerName: string, mode: PlayMode, url: string) => {
      if (startingRef.current) return
      startingRef.current = true

      const client = mode === 'solo' ? new LocalGameClient() : new SocketGameClient(url)
      try {
        await client.connect()
      } catch {
        client.close()
        setError(`Sunucuya bağlanılamadı: ${url}`)
        setConnecting(false)
        startingRef.current = false
        return
      }

      pendingRef.current = []
      attachedRef.current = false
      client.onMessage((msg) => {
        if (msg.type === 'joined') {
          setSession({ client, playerId: msg.playerId, state: msg.state, map: msg.map })
        } else if (!attachedRef.current && msg.type !== 'state') {
          pendingRef.current.push(msg)
        }
      })
      client.onDisconnect(() => {
        leaveClient()
        setError('Sunucuyla bağlantı koptu.')
      })
      clientRef.current = client
      // mayhem: karakter yok, sadece izleyici
      client.send(mode === 'mayhem' ? { type: 'spectate' } : { type: 'join', name: playerName })
      setConnecting(false)
      startingRef.current = false
    },
    [leaveClient],
  )

  useEffect(() => {
    if (autoStarted.current) return
    autoStarted.current = true
    const saved = loadName()
    // Açılışta bir kez, dış sistemle (sunucu bağlantısı) senkronize olmak için; setState'ler bağlantı bittikten sonra çalışır.
    // oxlint-disable-next-line react/set-state-in-effect
    if (saved) void start(saved, loadPlayMode(), loadServerUrl())
  }, [start])

  const takePending = useCallback(() => {
    attachedRef.current = true
    const pending = pendingRef.current
    pendingRef.current = []
    return pending
  }, [])

  // Oyundan menüye dön: karakter dünyadan kaldırılır, bağlantı kapanır.
  const exitToMenu = useCallback(() => {
    clientRef.current?.send({ type: 'leave' })
    leaveClient()
  }, [leaveClient])

  const chooseShotMode = (mode: ShotMode) => {
    setShotMode(mode)
    saveShotMode(mode)
  }

  const choosePlayMode = (mode: PlayMode) => {
    setPlayMode(mode)
    savePlayMode(mode)
  }

  if (session) {
    return (
      <GameCanvas
        client={session.client}
        playerId={session.playerId}
        initialState={session.state}
        initialMap={session.map}
        shotMode={shotMode}
        takePending={takePending}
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
          if (!name.trim() || connecting) return
          saveName(name)
          if (playMode !== 'solo') saveServerUrl(serverUrl)
          setError(null)
          setConnecting(true)
          void start(name, playMode, serverUrl.trim())
        }}
      >
        <input
          autoFocus
          maxLength={16}
          placeholder="İsmin"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="modes" role="group" aria-label="Oyun modu">
          {PLAY_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={playMode === m.id}
              onClick={() => choosePlayMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        {playMode !== 'solo' && (
          <input
            className="url"
            aria-label="Sunucu adresi"
            placeholder="Sunucu adresi"
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
          />
        )}

        <div className="modes" role="group" aria-label="Atış modu">
          {SHOT_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={shotMode === m.id}
              onClick={() => chooseShotMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="hint">{SHOT_MODES.find((m) => m.id === shotMode)?.hint}</p>

        <button className="start" type="submit" disabled={(!name.trim() && playMode !== 'mayhem') || connecting}>
          {connecting ? 'Bağlanılıyor...' : 'Başla'}
        </button>

        {error && <p className="hint error">{error}</p>}
      </form>
    </main>
  )
}
