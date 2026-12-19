export type PlayerId = string

export interface Player {
  id: PlayerId
  name: string
  x: number
  y: number
  /** Silahın baktığı yön, radyan (0 = sağ). */
  aim: number
}

export interface WorldState {
  players: Player[]
}

/** İstemcinin sunucuya gönderdiği mesajlar (niyetler). */
export type ClientMessage =
  | { type: 'join'; name: string }
  /** dx, dy: hareket yönü (-1..1), aim: nişan açısı. */
  | { type: 'input'; dx: number; dy: number; aim: number }

/** Sunucunun istemciye gönderdiği mesajlar. */
export type ServerMessage =
  | { type: 'joined'; playerId: PlayerId; state: WorldState }
  | { type: 'state'; state: WorldState }
