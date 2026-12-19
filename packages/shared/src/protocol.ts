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
  /** Yere basıyor mu? (Uzak zıplama sadece yerdeyken kullanılabilir, arayüz bunu gösterir.) */
  grounded: boolean
  /** Kamehameha round başına bir kez kullanılır; kullanıldı mı */
  beamUsed: boolean
  /** Bu roundda kalan parçalanan mermi hakkı */
  clustersLeft: number
  /** Karakteri ayırt eden renk (mayhem modunda), yoksa null: beyaz çizilir */
  color: string | null
}

/** normal: silah, cluster: parçalanabilen mermi, piece: parçalanmış küçük mermi */
export type ProjectileKind = 'normal' | 'cluster' | 'piece'

export interface Projectile {
  id: string
  kind: ProjectileKind
  owner: PlayerId
  x: number
  y: number
  vx: number
  vy: number
}

/**
 * Zeminde açılmış boşluk. Haritayı yeniden kurmak için sırayla uygulanır.
 * Varsayılan: (x, y) merkezli, r yarıçaplı daire.
 * `len` varsa ışın: (x, y)'den `a` radyan yönünde len uzunlukta, yarı kalınlığı r dikdörtgen.
 */
export interface Crater {
  x: number
  y: number
  r: number
  a?: number
  len?: number
}

/** Haritayı yeniden kurmak için: seed'den (ya da çizilmiş maskeden) başlangıç şekli, sonra çukurlar sırayla. */
export interface MapInfo {
  seed: number
  /** Çizilmiş harita (oda kuran çizdiyse): `encodeMask` çıktısı. Varsa seed yerine bu kullanılır. */
  mask?: string
  craters: Crater[]
}

/**
 * waiting: rakip yok, serbest atış (tur sistemi kapalı).
 * active: sıradaki oyuncu süre bitene kadar hareket edebilir, tek atışını yapabilir.
 * resolving: sıra bitti, mermi/patlama/düşme bitene kadar kimse bir şey yapamaz.
 * over: tur bitti (kazanan belli ya da berabere), yeni tur bekleniyor.
 */
export type TurnPhase = 'waiting' | 'active' | 'resolving' | 'over'

export interface TurnState {
  phase: TurnPhase
  /** Sırası olan oyuncu (waiting/over'da null) */
  currentId: PlayerId | null
  /** Aktif sırada kalan süre, saniye */
  timeLeft: number
  /** over fazında kazanan, berabereyse null */
  winnerId: PlayerId | null
  /** Sıradaki oyuncunun bu turda kalan uzak zıplama hakkı */
  leapsLeft: number
  /** Sıradaki oyuncu bu turdaki atışını yaptı mı? (turda tek atış) */
  shotUsed: boolean
  /** Sıradaki oyuncunun bu turda kalan kazma hakkı */
  digsLeft: number
}

export interface WorldState {
  players: Player[]
  projectiles: Projectile[]
  turn: TurnState
}

/** İstemcinin sunucuya gönderdiği mesajlar (niyetler). */
export type ClientMessage =
  | { type: 'join'; name: string }
  /** dx: yatay hareket (-1..1), jump: zıplama tuşu basılı mı, aim: nişan açısı. */
  | { type: 'input'; dx: number; jump: boolean; aim: number }
  /** Ateş: aim = nişan açısı, power = atış gücü (0..1). Gücün nasıl belirlendiği istemcinin işi. */
  | { type: 'fire'; aim: number; power: number }
  /** Uzak zıplama (skill): aim yönüne power (0..1) gücüyle fırlar. Turda 2 hak, yerdeyken kullanılır. */
  | { type: 'leap'; aim: number; power: number }
  /** Kazma (skill): aim yönünde küçük bir delik açar. Turda 10 hak, yerdeyken, basılı tutulabilir. */
  | { type: 'dig'; aim: number }
  /** Parçalanan mermi (skill): normal mermi gibi atılır, uçarken `split` ile 5'e bölünür. */
  | { type: 'cluster'; aim: number; power: number }
  /** Uçmakta olan parçalanan mermini böler. */
  | { type: 'split' }
  /** Kamehameha (skill): aim yönünde ışın. Round başına 1 hak, turdaki atışı harcar. */
  | { type: 'beam'; aim: number }
  /** Sırayı erken bitir. Sadece sıradaki oyuncu ve atışını yaptıktan sonra geçerli. */
  | { type: 'endTurn' }
  /** Karakter olmadan sadece izle (mayhem odası). Cevap: playerId'si boş `joined`. */
  | { type: 'spectate' }
  /** Mayhem oyun hızını değiştirir (1..5, tam sayı). Sadece izleyiciler, herkes için geçerli. */
  | { type: 'speed'; value: number }
  /** Oyundan ayrıl: karakter dünyadan kaldırılır. */
  | { type: 'leave' }

/** Sunucunun istemciye gönderdiği mesajlar. */
export type ServerMessage =
  | { type: 'joined'; playerId: PlayerId; state: WorldState; map: MapInfo }
  | { type: 'state'; state: WorldState }
  /** Yeni tur: herkes yeni haritada canı dolu olarak yeniden doğdu. */
  | { type: 'round'; state: WorldState; map: MapInfo }
  /** Zeminde delik açıldı. blast: mermi patlaması (halka efekti gösterilir), değilse kazma. */
  /** Sunucu performans ölçümü (mayhem odasına her saniye): son saniyedeki tick süreleri. */
  | { type: 'stats'; speed: number; tickAvgMs: number; tickMaxMs: number; players: number; projectiles: number }
  | ({ type: 'crater'; blast: boolean } & Crater)
  /** Uzun süre mesaj gelmediği için (ekran kapandı, sekme gizlendi) oyundan düşürüldün; karakterin silindi. */
  | { type: 'kicked'; reason: 'idle' }
