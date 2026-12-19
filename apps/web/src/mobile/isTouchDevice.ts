/**
 * Dokunmatik (mobil) istemci mi? Parmakla kullanılan cihazlarda ekran tuşları açılır.
 * Masaüstünde denemek için adrese `?touch` eklenebilir (örn. tarayıcının cihaz öykünmesiyle).
 */
export function isTouchDevice(): boolean {
  const params = new URLSearchParams(window.location.search)
  if (params.has('touch')) return params.get('touch') !== '0'
  return window.matchMedia('(pointer: coarse)').matches
}
