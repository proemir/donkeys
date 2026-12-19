import type { CustomMap } from '@donkeys/shared'
import type { ShotMode } from './game/ShotMode.ts'
import { DEFAULT_SERVER_URL, type PlayMode } from './net/PlayMode.ts'

const NAME_KEY = 'donkeys:name'
const SHOT_MODE_KEY = 'donkeys:shotMode'
const PLAY_MODE_KEY = 'donkeys:playMode'
const SERVER_URL_KEY = 'donkeys:serverUrl'
const CUSTOM_MAP_KEY = 'donkeys:customMap'

// localStorage kapalıysa (gizli mod, kota vb.) oyun yine de çalışsın diye try/catch.
export function loadName(): string {
  try {
    return localStorage.getItem(NAME_KEY)?.trim().slice(0, 16) ?? ''
  } catch {
    return ''
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name.trim().slice(0, 16))
  } catch {
    // kaydedilemedi, sorun değil
  }
}

export function loadShotMode(): ShotMode {
  try {
    return localStorage.getItem(SHOT_MODE_KEY) === 'distance' ? 'distance' : 'charge'
  } catch {
    return 'charge'
  }
}

export function saveShotMode(mode: ShotMode) {
  try {
    localStorage.setItem(SHOT_MODE_KEY, mode)
  } catch {
    // kaydedilemedi, sorun değil
  }
}

export function loadPlayMode(): PlayMode {
  try {
    const saved = localStorage.getItem(PLAY_MODE_KEY)
    return saved === 'online' || saved === 'mayhem' || saved === 'host' || saved === 'join' ? saved : 'solo'
  } catch {
    return 'solo'
  }
}

export function savePlayMode(mode: PlayMode) {
  try {
    localStorage.setItem(PLAY_MODE_KEY, mode)
  } catch {
    // kaydedilemedi, sorun değil
  }
}

export function loadServerUrl(): string {
  try {
    return localStorage.getItem(SERVER_URL_KEY) || DEFAULT_SERVER_URL
  } catch {
    return DEFAULT_SERVER_URL
  }
}

export function saveServerUrl(url: string) {
  try {
    localStorage.setItem(SERVER_URL_KEY, url.trim())
  } catch {
    // kaydedilemedi, sorun değil
  }
}

/** Oda için çizilen son harita (sayfa yenilense de kalsın). */
export function loadCustomMap(): CustomMap | null {
  try {
    const raw = localStorage.getItem(CUSTOM_MAP_KEY)
    if (!raw) return null
    const map = JSON.parse(raw) as CustomMap
    return typeof map.mask === 'string' && Array.isArray(map.spawns) ? map : null
  } catch {
    return null
  }
}

/** null: kaydı sil (rastgele harita). */
export function saveCustomMap(map: CustomMap | null) {
  try {
    if (map) localStorage.setItem(CUSTOM_MAP_KEY, JSON.stringify(map))
    else localStorage.removeItem(CUSTOM_MAP_KEY)
  } catch {
    // kaydedilemedi (kota vb.), sorun değil: bu oturumda yine kullanılır
  }
}
