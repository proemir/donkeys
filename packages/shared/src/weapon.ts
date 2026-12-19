import { MAX_CHARGE_TIME, PROJECTILE_MAX_SPEED, PROJECTILE_MIN_SPEED } from './constants.ts'

/** Şarj oranı 0..1 (basılı tutma süresi saniye cinsinden). */
export function chargeRatio(chargeSeconds: number): number {
  if (!Number.isFinite(chargeSeconds)) return 0
  return Math.max(0, Math.min(1, chargeSeconds / MAX_CHARGE_TIME))
}

/** Basılı tutma süresine göre merminin ilk hızı. */
export function chargeToSpeed(chargeSeconds: number): number {
  return PROJECTILE_MIN_SPEED + (PROJECTILE_MAX_SPEED - PROJECTILE_MIN_SPEED) * chargeRatio(chargeSeconds)
}
