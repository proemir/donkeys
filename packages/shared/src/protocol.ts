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
  /** dx: yatay hareket (-1..1), jump: zıplama tuşu basılı mı, aim: nişan açısı. */
  | { type: 'input'; dx: number; jump: boolean; aim: number }

/** Sunucunun istemciye gönderdiği mesajlar. */
export type ServerMessage =
  | { type: 'joined'; playerId: PlayerId; state: WorldState }
  | { type: 'state'; state: WorldState }
