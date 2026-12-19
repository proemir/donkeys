/** solo: tarayıcıda tek başına (sunucusuz). online: sunucuya bağlan. mayhem: sunucuda 10 bot oynar, sen izlersin. */
export type PlayMode = 'solo' | 'online' | 'mayhem'

export const PLAY_MODES: { id: PlayMode; label: string }[] = [
  { id: 'solo', label: 'Tek başına' },
  { id: 'online', label: 'Çevrimiçi' },
  { id: 'mayhem', label: 'Mayhem (izle)' },
]

export const DEFAULT_SERVER_URL: string =
  (import.meta.env.VITE_SERVER_URL as string | undefined) ?? 'http://localhost:3001'
