import { Peer, type DataConnection } from 'peerjs'
import { GameServer, ManualServerTransport, type CustomMap, type ServerConnection } from '@donkeys/shared'
import { LoopbackClient } from './LoopbackClient.ts'
import { newRoomCode, peerIdFromCode } from './roomCode.ts'
import { workerScheduler } from './workerInterval.ts'

/** Host dahil en fazla oyuncu/izleyici sayısı. */
const MAX_CONNECTIONS = 8
const OPEN_TIMEOUT_MS = 10000
const CODE_RETRIES = 5

function fromDataConnection(conn: DataConnection): ServerConnection {
  return {
    send: (msg) => {
      if (conn.open) conn.send(msg)
    },
    onMessage: (h) => conn.on('data', h),
    onClose: (h) => {
      conn.on('close', h)
      conn.on('error', h)
    },
    close: () => conn.close(),
  }
}

/** PeerJS'e kayıt olur, boş bir oda kodu bulana kadar dener. */
function openPeer(): Promise<{ peer: Peer; code: string }> {
  return new Promise((resolve, reject) => {
    let attempts = 0
    const tryOpen = () => {
      const code = newRoomCode()
      const peer = new Peer(peerIdFromCode(code))
      const timer = setTimeout(() => {
        peer.destroy()
        reject(new Error('Eşleştirme sunucusuna ulaşılamadı'))
      }, OPEN_TIMEOUT_MS)
      peer.on('open', () => {
        clearTimeout(timer)
        resolve({ peer, code })
      })
      peer.on('error', (err) => {
        clearTimeout(timer)
        peer.destroy()
        if (err.type === 'unavailable-id' && ++attempts < CODE_RETRIES) tryOpen()
        else reject(new Error(err.message))
      })
    }
    tryOpen()
  })
}

export interface HostedRoom {
  /** Host'un kendi oyuncusu (menüdeki Başla ile aynı akış). */
  client: LoopbackClient
  code: string
}

/**
 * Bu sekmede oyun sunucusunu (GameServer) çalıştırır, diğer oyunculara WebRTC ile açar.
 * Host'un kendisi de bellekten (LoopbackClient) aynı sunucuya bağlanır. Client.close() odayı kapatır.
 * `custom`: oda kuranın çizdiği harita, yoksa her tur rastgele harita.
 */
export async function hostRoom(custom?: CustomMap): Promise<HostedRoom> {
  const { peer, code } = await openPeer()
  const transport = new ManualServerTransport()
  const server = new GameServer(transport, workerScheduler, { custom })
  let connections = 0

  peer.on('connection', (conn) => {
    conn.on('open', () => {
      if (connections >= MAX_CONNECTIONS) return conn.close() // oda dolu
      connections++
      conn.on('close', () => connections--)
      transport.accept(fromDataConnection(conn))
    })
  })

  transport.onTransportClose(() => peer.destroy())
  const client = new LoopbackClient(
    (conn) => {
      connections++
      transport.accept(conn)
    },
    () => server.stop(),
  )
  server.start()
  return { client, code }
}
