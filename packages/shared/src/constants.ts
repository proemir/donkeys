export const WORLD_WIDTH = 1280
export const WORLD_HEIGHT = 720
export const PLAYER_RADIUS = 10
/** Yatay hız, piksel / saniye */
export const PLAYER_SPEED = 200
/** Yerçekimi ivmesi, piksel / saniye² */
export const GRAVITY = 1800
/** Tam basılı tutulan zıplamanın yukarı hızı, piksel / saniye (yükseklik ≈ hız² / 2·yerçekimi) */
export const JUMP_SPEED = 450
/** Tuş erken bırakılınca yükseliş bu hıza kesilir: kısa basış = alçak zıplama */
export const JUMP_MIN_SPEED = 200
/** Havada (zıplama hakkı yokken) basılan zıplama tuşu bu kadar saniye hatırlanır, yere değince zıplar */
export const JUMP_BUFFER_TIME = 0.12
/** Havadayken yapılabilen ek zıplama sayısı (1 = çift zıplama) */
export const MAX_AIR_JUMPS = 1
/** Mermi yere çarpınca açılan çukurun yarıçapı */
export const CRATER_RADIUS = 22
/** Çukur açılınca ana zeminden kopan ve bu pikselden küçük parçalar yok edilir */
export const DEBRIS_MAX_SIZE = 400
/** Yürürken tırmanabildiği en fazla yükseklik (1 piksel yatay hareket başına) */
export const PLAYER_STEP_HEIGHT = 2
/** Merminin çıktığı nokta: karakter merkezinden namlu ucuna uzaklık */
export const MUZZLE_DISTANCE = PLAYER_RADIUS + 16
export const PROJECTILE_RADIUS = 3
/** Mermi ilk hızı: anlık tıklama (min) ile tam şarj (max) arası, piksel / saniye */
export const PROJECTILE_MIN_SPEED = 400
export const PROJECTILE_MAX_SPEED = 1500
/** Bu kadar saniye basılı tutunca şarj tamamlanır */
export const MAX_CHARGE_TIME = 1.2
/** Mesafe modunda: mouse karakterden bu kadar (dünya pikseli) uzaktaysa tam güç */
export const DISTANCE_FULL_POWER = 400
/** Oyuncunun başlangıç canı */
export const PLAYER_MAX_HP = 100
/** Mermi patlayınca bu yarıçap (+ oyuncu yarıçapı) içindekiler hasar alır */
export const BLAST_RADIUS = 36
/** Patlamanın tam merkezindeki hasar, kenara doğru doğrusal azalır */
export const BLAST_MAX_DAMAGE = 50
/** Tur bitip (kazanan belli olunca ya da herkes ölünce) yeni tur başlamadan önce beklenen süre, saniye */
export const ROUND_RESTART_DELAY = 4
/** Bir oyuncunun sırasının uzunluğu, saniye. Ateş edilince sayaç durur. */
export const TURN_TIME = 20
/**
 * Oyuncudan bu kadar saniye hiç mesaj gelmezse oyundan düşürülür (karakteri silinir).
 * İstemci her karede girdi gönderir; ekran kapanınca / sekme gizlenince bu durur.
 */
export const IDLE_KICK_SECONDS = 5
/** Mermi bittikten sonra sıra geçmeden önce minimum bekleme (patlama etkileri otursun) */
export const TURN_SETTLE_TIME = 0.8
/** Biri havada/düşerken sıra en fazla bu kadar beklenir */
export const TURN_SETTLE_MAX = 3
/** Uzak zıplama (skill): turda en fazla bu kadar kullanılır */
export const LEAPS_PER_TURN = 2
/** Güç 0 ile 1'de fırlatma hızı, piksel / saniye. Tam güçte 45° ≈ 270 piksel menzil (v² / yerçekimi) */
export const LEAP_MIN_SPEED = 100
export const LEAP_MAX_SPEED = 700
/** Yer sürtünmesi: yerdeyken dış hıza (fırlatma, itme, patlama) uygulanan sönme katsayısı (1/saniye) */
export const GROUND_FRICTION = 10
/** Kazma (skill): turda bu kadar kazma darbesi. Tık basılı tutuldukça DIG_INTERVAL aralıkla kullanılır. */
export const DIGS_PER_TURN = 10
/** Bir kazma darbesinin açtığı dairenin yarıçapı (patlamadan küçük, karakter içinden geçecek genişlikte) */
export const DIG_RADIUS = 12
/** Darbenin merkezi: karakter merkezinden nişan yönünde bu kadar uzakta */
export const DIG_DISTANCE = 10
/** Bir darbenin kullanılması için deliğin içinde en az bu kadar dolu piksel olmalı (yoksa boşa gider, hak harcanmaz) */
export const DIG_MIN_SOLID = 12
/** Basılı tutarken iki darbe arası minimum süre, saniye */
export const DIG_INTERVAL = 0.12
/** Karakterler arası sürtünme katsayısı (Coulomb): temas yüzeyi boyunca kayma ne kadar yavaşlar */
export const CHARACTER_FRICTION = 0.4
/** Karakter çarpışmasında geri tepme (0 = yapışık, 1 = tam esnek) */
export const CHARACTER_RESTITUTION = 0.2
/** Patlamanın merkezde karakterlere verdiği en yüksek hız, piksel / saniye (mesafeyle doğrusal azalır) */
export const BLAST_KNOCKBACK = 650
/** Kamehameha (skill): round başına (yeni harita gelene kadar) 1 kullanım. Dikdörtgen ışın, nişan yönünde ekranın sonuna kadar */
export const BEAM_LENGTH = 1500
/** Işının yarı kalınlığı (toplam 50 piksel) */
export const BEAM_HALF_WIDTH = 25
export const BEAM_DAMAGE = 40
/** Işın efektinin ekranda kalma süresi, saniye (hasar ve toprak silme anlık) */
export const BEAM_VISIBLE_TIME = 0.4
/** Parçalanan mermi (skill): round başına hak, parça sayısı ve parçanın normal mermiye göre gücü */
export const CLUSTERS_PER_ROUND = 10
export const CLUSTER_PIECES = 5
/** Parçalanan mermi normal mermiden bu kadar daha yavaş uçar (hız çarpanı) */
export const CLUSTER_SPEED_FACTOR = 0.7
export const CLUSTER_PIECE_STRENGTH = 0.3
/** Parçalar yatayda bu hız farkıyla yelpazelenir (piksel / saniye), aşağı doğru yağar */
export const CLUSTER_SPREAD_SPEED = 90
/** Parçaların en az bu hızla aşağı düşmeye başlaması (piksel / saniye) */
export const CLUSTER_DROP_SPEED = 150
/** Mayhem modu: bot sayısı ve karakterleri birbirinden ayıran renkler */
export const MAYHEM_BOTS = 10
/** Mayhem oyun hızı sınırı (1x…5x): her gerçek tick'te bu kadar simülasyon adımı çalışır */
export const MAYHEM_MAX_SPEED = 5
export const MAYHEM_COLORS = [
  '#ff5a5a',
  '#ff9f43',
  '#ffd93d',
  '#a3e635',
  '#34d399',
  '#2dd4bf',
  '#38bdf8',
  '#6366f1',
  '#c084fc',
  '#f472b6',
  '#e2e8f0',
  '#b45309',
]
/** Sunucu/simülasyon tick hızı */
export const TICK_RATE = 60
