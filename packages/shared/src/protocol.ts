export type PlayerId = string

export interface Player {
  id: PlayerId
  name: string
  x: number
  y: number
  /** Silahın baktığı yön, radyan (0 = sağ). */
  aim: number
}

export interface Projectile {
  id: string
  owner: PlayerId
  x: number
  y: number
  vx: number
  vy: number
}

/** Zeminde açılmış çukur (daire). Haritayı yeniden kurmak için sırayla uygulanır. */
export interface Crater {
  x: number
  y: number
  r: number
}

export interface WorldState {
  players: Player[]
  projectiles: Projectile[]
}

/** İstemcinin sunucuya gönderdiği mesajlar (niyetler). */
export type ClientMessage =
  | { type: 'join'; name: string }
  /** dx: yatay hareket (-1..1), jump: zıplama tuşu basılı mı, aim: nişan açısı. */
  | { type: 'input'; dx: number; jump: boolean; aim: number }
  /** Ateş: aim = nişan açısı, charge = tıkı basılı tutma süresi (saniye). */
  | { type: 'fire'; aim: number; charge: number }

/** Sunucunun istemciye gönderdiği mesajlar. */
export type ServerMessage =
  /** craters: o ana kadar açılmış tüm çukurlar (sırayla uygulanırsa harita oluşur). */
  | { type: 'joined'; playerId: PlayerId; state: WorldState; craters: Crater[] }
  | { type: 'state'; state: WorldState }
  | ({ type: 'crater' } & Crater)
