const NAME_KEY = 'donkeys:name'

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
