import { useCallback, useEffect, useRef, useState } from 'react'
import type { CustomMap, MapInfo, PlayerId, ServerMessage, WorldState } from '@donkeys/shared'
import GameCanvas from './GameCanvas.tsx'
import MapEditor from './MapEditor.tsx'
import { SHOT_MODES, type ShotMode } from './game/ShotMode.ts'
import type { GameClient } from './net/GameClient.ts'
import { GameConnector, type Endpoint } from './net/GameConnector.ts'
import { PLAY_MODES, type PlayMode } from './net/PlayMode.ts'
import {
  loadCustomMap,
  loadName,
  loadPlayMode,
  loadServerUrl,
  loadShotMode,
  saveCustomMap,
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
  /** Oda kurduysak: diğerlerinin katılması için kod. */
  roomCode?: string
}

/** Menüdeki seçimi bağlantı hedefine çevirir. */
function endpointFor(mode: PlayMode, url: string, room: string, custom: CustomMap | null): Endpoint {
  switch (mode) {
    case 'solo':
      return { kind: 'solo' }
    case 'host':
      return { kind: 'p2p-host', custom: custom ?? undefined }
    case 'join':
      return { kind: 'p2p-join', code: room }
    default:
      return { kind: 'socket', url }
  }
}

/** Sayfa görünürse hemen, gizliyse tekrar görünür olunca bir kez çalıştırır. */
function rejoinWhenVisible(run: () => void) {
  if (document.visibilityState === 'visible') return run()
  const onChange = () => {
    if (document.visibilityState !== 'visible') return
    document.removeEventListener('visibilitychange', onChange)
    run()
  }
  document.addEventListener('visibilitychange', onChange)
}

/** Paylaşılan link (?room=KOD) ile açıldıysa kod. */
const roomFromUrl = () => new URLSearchParams(window.location.search).get('room')?.trim() ?? ''

/** Açılışta otomatik bağlanılmayacak modlar: oda kurmak/katılmak bilinçli bir tıklama ister. */
const AUTO_MODES: PlayMode[] = ['solo', 'online', 'mayhem']

/** Açılışta otomatik başlatılacak mod: paylaşılan oda linki ya da kayıtlı mod. Yoksa menüde kal. */
function autoStartMode(): PlayMode | null {
  if (roomFromUrl()) return 'join'
  const saved = loadPlayMode()
  return AUTO_MODES.includes(saved) ? saved : null
}

export default function App() {
  const [name, setName] = useState(loadName)
  const [shotMode, setShotMode] = useState<ShotMode>(loadShotMode)
  const [playMode, setPlayMode] = useState<PlayMode>(() => (roomFromUrl() ? 'join' : loadPlayMode()))
  const [serverUrl, setServerUrl] = useState(loadServerUrl)
  const [roomCode, setRoomCode] = useState(roomFromUrl)
  const [session, setSession] = useState<Session | null>(null)
  // Kayıtlı isim varsa açılışta otomatik bağlanılır, o yüzden baştan 'bağlanıyor' başlar.
  const [connecting, setConnecting] = useState(() => loadName() !== '' && autoStartMode() !== null)
  const [error, setError] = useState<string | null>(null)
  /** Oda kurarken kullanılacak çizilmiş harita (null: her tur rastgele). */
  const [customMap, setCustomMap] = useState<CustomMap | null>(loadCustomMap)
  const [editing, setEditing] = useState(false)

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
    async (playerName: string, mode: PlayMode, url: string, room: string, custom: CustomMap | null = null) => {
      if (startingRef.current) return
      startingRef.current = true

      let connected
      try {
        connected = await GameConnector.connect(endpointFor(mode, url, room, custom))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Bağlanılamadı')
        setConnecting(false)
        startingRef.current = false
        return
      }
      const { client } = connected

      pendingRef.current = []
      attachedRef.current = false
      client.onMessage((msg) => {
        if (msg.type === 'kicked') {
          if (connected.roomCode) {
            // oda kuran: oda (sunucu) bu sekmede çalışıyor, kapatma. Sekmeye dönünce yeniden katıl.
            rejoinWhenVisible(() => client.send({ type: 'join', name: playerName }))
          } else {
            leaveClient()
            setError('Ekranın kapandığı ya da sekme arka planda kaldığı için oyundan düşürüldün.')
          }
        } else if (msg.type === 'joined') {
          setSession({
            client,
            playerId: msg.playerId,
            state: msg.state,
            map: msg.map,
            roomCode: connected.roomCode,
          })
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
    const mode = autoStartMode()
    // Açılışta bir kez, dış sistemle (sunucu bağlantısı) senkronize olmak için; setState'ler bağlantı bittikten sonra çalışır.
    // oxlint-disable-next-line react/set-state-in-effect
    if (saved && mode) void start(saved, mode, loadServerUrl(), roomFromUrl())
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
      <>
        <GameCanvas
          client={session.client}
          playerId={session.playerId}
          initialState={session.state}
          initialMap={session.map}
          shotMode={shotMode}
          takePending={takePending}
          onExit={exitToMenu}
        />
        {session.roomCode && <RoomBadge code={session.roomCode} />}
      </>
    )
  }

  const chooseCustomMap = (map: CustomMap | null) => {
    setCustomMap(map)
    saveCustomMap(map)
  }

  if (editing) {
    return (
      <MapEditor
        initial={customMap}
        onCancel={() => setEditing(false)}
        onSave={(map) => {
          chooseCustomMap(map)
          setEditing(false)
        }}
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
          if (playMode === 'online' || playMode === 'mayhem') saveServerUrl(serverUrl)
          setError(null)
          setConnecting(true)
          void start(name, playMode, serverUrl.trim(), roomCode, customMap)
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
        {(playMode === 'online' || playMode === 'mayhem') && (
          <input
            className="url"
            aria-label="Sunucu adresi"
            placeholder="Sunucu adresi"
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
          />
        )}
        {playMode === 'join' && (
          <input
            className="url"
            aria-label="Oda kodu"
            placeholder="Oda kodu"
            maxLength={8}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value)}
          />
        )}
        {playMode === 'host' && (
          <>
            <p className="hint">Sunucu bu sekmede çalışır: sekmeyi açık tut. Kodu ya da linki arkadaşlarına gönder.</p>
            <div className="modes" role="group" aria-label="Harita">
              <button type="button" aria-pressed={!customMap} onClick={() => chooseCustomMap(null)}>
                Rastgele harita
              </button>
              <button type="button" aria-pressed={!!customMap} onClick={() => setEditing(true)}>
                {customMap ? 'Haritamı düzenle' : 'Harita çiz'}
              </button>
            </div>
            {customMap && (
              <p className="hint">
                Çizdiğin harita kullanılacak,{' '}
                {customMap.spawns.length > 0
                  ? `${customMap.spawns.length} doğma noktası.`
                  : 'doğma noktası yok: rastgele yerlerde doğulur.'}
              </p>
            )}
          </>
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

        <button
          className="start"
          type="submit"
          disabled={(!name.trim() && playMode !== 'mayhem') || (playMode === 'join' && !roomCode.trim()) || connecting}
        >
          {connecting ? 'Bağlanılıyor...' : 'Başla'}
        </button>

        {error && <p className="hint error">{error}</p>}
      </form>
    </main>
  )
}

/** Oda kuran oyuncuya oda kodunu ve paylaşılabilir linki gösterir. */
function RoomBadge({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  const link = `${window.location.origin}${window.location.pathname}?room=${code}`
  const copy = () => {
    void navigator.clipboard?.writeText(link).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }
  return (
    <div className="room-badge">
      Oda: <strong>{code}</strong>
      <button type="button" onClick={copy} onPointerDown={(e) => e.stopPropagation()}>
        {copied ? 'Kopyalandı' : 'Linki kopyala'}
      </button>
    </div>
  )
}
