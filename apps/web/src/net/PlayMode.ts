/**
 * solo: tarayıcıda tek başına (sunucusuz). online: sunucuya bağlan. mayhem: sunucuda 10 bot oynar, sen izlersin.
 * host: bu sekmede oda kur (sunucu bu sekmede çalışır). join: oda koduyla birinin odasına katıl.
 */
export type PlayMode = 'solo' | 'online' | 'mayhem' | 'host' | 'join'

export const PLAY_MODES: { id: PlayMode; label: string }[] = [
  { id: 'solo', label: 'Tek başına' },
  { id: 'online', label: 'Çevrimiçi' },
  { id: 'host', label: 'Oda kur' },
  { id: 'join', label: 'Odaya katıl' },
  { id: 'mayhem', label: 'Mayhem (izle)' },
]

export const DEFAULT_SERVER_URL: string =
  (import.meta.env.VITE_SERVER_URL as string | undefined) ?? 'http://localhost:3001'
