export type PlayerId = string

export interface Player {
  id: PlayerId
  name: string
}

export interface WorldState {
  players: Player[]
}

/** İstemcinin sunucuya gönderdiği mesajlar (niyetler). */
export type ClientMessage = { type: 'join'; name: string }

/** Sunucunun istemciye gönderdiği mesajlar. */
export type ServerMessage =
  | { type: 'joined'; playerId: PlayerId; state: WorldState }
  | { type: 'state'; state: WorldState }
