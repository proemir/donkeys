import type { ShotMode } from './game/ShotMode.ts'

const NAME_KEY = 'donkeys:name'
const SHOT_MODE_KEY = 'donkeys:shotMode'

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
