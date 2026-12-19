import type { ClientMessage, PlayerId, ServerMessage, WorldState } from './protocol.ts'

/**
 * Oyun kurallarının tek yeri. Şimdilik tarayıcıda (LocalGameClient),
 * ileride gerçek sunucuda aynen çalışacak.
 */
export class World {
  private players = new Map<PlayerId, { id: PlayerId; name: string }>()
  private nextId = 1

  state(): WorldState {
    return { players: [...this.players.values()] }
  }

  /** Bir istemci mesajını işler, gönderilecek cevapları döndürür. */
  handle(msg: ClientMessage): ServerMessage[] {
    switch (msg.type) {
      case 'join': {
        const id = String(this.nextId++)
        this.players.set(id, { id, name: msg.name.trim().slice(0, 16) })
        return [{ type: 'joined', playerId: id, state: this.state() }]
      }
    }
  }
}
