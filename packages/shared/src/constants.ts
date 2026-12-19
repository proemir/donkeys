export const WORLD_WIDTH = 1280
export const WORLD_HEIGHT = 720
export const PLAYER_RADIUS = 20
/** Yatay hız, piksel / saniye */
export const PLAYER_SPEED = 280
/** Yerçekimi ivmesi, piksel / saniye² */
export const GRAVITY = 1800
/** Zıplama anındaki yukarı hız, piksel / saniye */
export const JUMP_SPEED = 700
/** Zemin kalınlığı (dünyanın altından yukarı doğru) */
export const GROUND_HEIGHT = 100
/** Zeminin başladığı y (başlangıçta düz) */
export const GROUND_Y = WORLD_HEIGHT - GROUND_HEIGHT
/** En alttaki kırılmaz katman, oyuncular dünyadan düşmesin diye */
export const BEDROCK_HEIGHT = 12
export const BEDROCK_Y = WORLD_HEIGHT - BEDROCK_HEIGHT
/** Mermi yere çarpınca açılan çukurun yarıçapı */
export const CRATER_RADIUS = 40
/** Yürürken tırmanabildiği en fazla yükseklik (1 piksel yatay hareket başına) */
export const PLAYER_STEP_HEIGHT = 2
/** Merminin çıktığı nokta: karakter merkezinden namlu ucuna uzaklık */
export const MUZZLE_DISTANCE = PLAYER_RADIUS + 32
export const PROJECTILE_RADIUS = 5
/** Mermi ilk hızı: anlık tıklama (min) ile tam şarj (max) arası, piksel / saniye */
export const PROJECTILE_MIN_SPEED = 400
export const PROJECTILE_MAX_SPEED = 1500
/** Bu kadar saniye basılı tutunca şarj tamamlanır */
export const MAX_CHARGE_TIME = 1.2
/** Sunucu/simülasyon tick hızı */
export const TICK_RATE = 60
