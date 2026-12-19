export type PlayerId = string

export interface Player {
  id: PlayerId
  name: string
  x: number
  y: number
  /** Silahın baktığı yön, radyan (0 = sağ). */
  aim: number
  /** Can, 0..PLAYER_MAX_HP. 0 = ölü. */
  hp: number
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

/** Haritayı yeniden kurmak için: seed'den başlangıç şekli, sonra çukurlar sırayla. */
export interface MapInfo {
  seed: number
  craters: Crater[]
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
  /** Ateş: aim = nişan açısı, power = atış gücü (0..1). Gücün nasıl belirlendiği istemcinin işi. */
  | { type: 'fire'; aim: number; power: number }
  /** Oyundan ayrıl: karakter dünyadan kaldırılır. */
  | { type: 'leave' }

/** Sunucunun istemciye gönderdiği mesajlar. */
export type ServerMessage =
  | { type: 'joined'; playerId: PlayerId; state: WorldState; map: MapInfo }
  | { type: 'state'; state: WorldState }
  /** Yeni tur: herkes yeni haritada canı dolu olarak yeniden doğdu. */
  | { type: 'round'; state: WorldState; map: MapInfo }
  | ({ type: 'crater' } & Crater)
