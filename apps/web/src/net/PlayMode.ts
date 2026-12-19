/** solo: tarayıcıda tek başına (sunucusuz). online: sunucuya bağlan. */
export type PlayMode = 'solo' | 'online'

export const PLAY_MODES: { id: PlayMode; label: string }[] = [
  { id: 'solo', label: 'Tek başına' },
  { id: 'online', label: 'Çevrimiçi' },
]

export const DEFAULT_SERVER_URL: string =
  (import.meta.env.VITE_SERVER_URL as string | undefined) ?? 'http://localhost:3001'
