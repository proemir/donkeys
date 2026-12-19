export const WORLD_WIDTH = 1280
export const WORLD_HEIGHT = 720
export const PLAYER_RADIUS = 10
/** Yatay hız, piksel / saniye */
export const PLAYER_SPEED = 200
/** Yerçekimi ivmesi, piksel / saniye² */
export const GRAVITY = 1800
/** Zıplama anındaki yukarı hız, piksel / saniye */
export const JUMP_SPEED = 520
/** En alttaki kırılmaz katman, oyuncular dünyadan düşmesin diye */
export const BEDROCK_HEIGHT = 12
export const BEDROCK_Y = WORLD_HEIGHT - BEDROCK_HEIGHT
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
/** Sunucu/simülasyon tick hızı */
export const TICK_RATE = 60
