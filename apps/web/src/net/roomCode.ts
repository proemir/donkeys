// 0/O ve 1/I/L karışmasın diye çıkarıldı
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 5

export const newRoomCode = () =>
  Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('')

/** Kullanıcının yazdığı kodu normalleştirir (boşluk ve küçük harf toleransı). */
export const normalizeRoomCode = (code: string) => code.trim().toUpperCase()

/** PeerJS'in ortak sunucusunda tüm uygulamalar aynı ad alanını paylaşır: önek çakışmayı önler. */
export const peerIdFromCode = (code: string) => `donkeys-${normalizeRoomCode(code)}`
