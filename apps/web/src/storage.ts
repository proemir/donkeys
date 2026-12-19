import type { ShotMode } from './game/ShotMode.ts'
import { DEFAULT_SERVER_URL, type PlayMode } from './net/PlayMode.ts'

const NAME_KEY = 'donkeys:name'
const SHOT_MODE_KEY = 'donkeys:shotMode'
const PLAY_MODE_KEY = 'donkeys:playMode'
const SERVER_URL_KEY = 'donkeys:serverUrl'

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
