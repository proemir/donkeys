import type { CustomMap } from '@donkeys/shared'
import type { GameClient } from './GameClient.ts'
import { LocalGameClient } from './LocalGameClient.ts'
import { PeerGameClient } from './PeerGameClient.ts'
import { hostRoom } from './PeerHostClient.ts'
import { normalizeRoomCode } from './roomCode.ts'
import { SocketGameClient } from './SocketGameClient.ts'

/** Oyuna nereden bağlanılacağı. Yeni bir taşıma eklemek = buraya bir seçenek ve bir case. */
export type Endpoint =
  /** Tarayıcıda tek başına, ağ yok. */
  | { kind: 'solo' }
  /** Ayrı çalışan sunucu (Socket.IO). Sunucu mantığı apps/server'da, GameServer'ı kullanır. */
  | { kind: 'socket'; url: string }
  /** Bu sekmede sunucu kur (GameServer burada çalışır), diğerleri WebRTC ile bağlanır. */
  | { kind: 'p2p-host'; custom?: CustomMap }
  /** Başka birinin sekmesinde kurulan odaya WebRTC ile katıl. */
  | { kind: 'p2p-join'; code: string }

export interface Connected {
  client: GameClient
  /** Sadece p2p-host: diğer oyuncuların girmesi için oda kodu. */
  roomCode?: string
}

/**
 * Socket.IO ile WebRTC arasındaki farkı saklar: arayüz hep `GameClient`.
 * Oyun ve menü hangi taşımanın kullanıldığını bilmek zorunda değil, sadece bir Endpoint verir.
 */
export class GameConnector {
  /** Bağlantıyı kurar. Kurulamazsa okunabilir bir mesajla Error fırlatır. */
  static async connect(endpoint: Endpoint): Promise<Connected> {
    switch (endpoint.kind) {
      case 'solo':
        return GameConnector.open(new LocalGameClient())
      case 'socket':
        return GameConnector.open(new SocketGameClient(endpoint.url), `Sunucuya bağlanılamadı: ${endpoint.url}`)
      case 'p2p-join': {
        const code = normalizeRoomCode(endpoint.code)
        if (!code) throw new Error('Oda kodunu yaz')
        return GameConnector.open(new PeerGameClient(code), `Odaya bağlanılamadı: ${code}`)
      }
      case 'p2p-host': {
        let room
        try {
          room = await hostRoom(endpoint.custom)
        } catch (err) {
          throw new Error(`Oda kurulamadı: ${err instanceof Error ? err.message : String(err)}`)
        }
        const connected = await GameConnector.open(room.client)
        return { ...connected, roomCode: room.code }
      }
    }
  }

  private static async open(client: GameClient, failMessage?: string): Promise<Connected> {
    try {
      await client.connect()
    } catch (err) {
      client.close()
      const reason = err instanceof Error ? err.message : ''
      throw new Error(failMessage ? `${failMessage}${reason ? ` (${reason})` : ''}` : reason || 'Bağlanılamadı')
    }
    return { client }
  }
}
