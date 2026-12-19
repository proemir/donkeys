import {
  DISTANCE_FULL_POWER,
  LEAP_MAX_SPEED,
  LEAP_MIN_SPEED,
  MAX_CHARGE_TIME,
  PROJECTILE_MAX_SPEED,
  PROJECTILE_MIN_SPEED,
} from './constants.ts'

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0
}

/** Basılı tutma süresinden (saniye) güç, 0..1. */
export function chargeRatio(chargeSeconds: number): number {
  return clamp01(chargeSeconds / MAX_CHARGE_TIME)
}

/** Mouse'un karakterden uzaklığından (dünya pikseli) güç, 0..1. */
export function distanceToPower(distance: number): number {
  return clamp01(distance / DISTANCE_FULL_POWER)
}

/** Güçten (0..1) merminin ilk hızı, piksel / saniye. */
export function powerToSpeed(power: number): number {
  return PROJECTILE_MIN_SPEED + (PROJECTILE_MAX_SPEED - PROJECTILE_MIN_SPEED) * clamp01(power)
}

/** Uzak zıplama için güçten (0..1) fırlatma hızı, piksel / saniye. Mermiden çok daha yavaş. */
export function powerToLeapSpeed(power: number): number {
  return LEAP_MIN_SPEED + (LEAP_MAX_SPEED - LEAP_MIN_SPEED) * clamp01(power)
}
