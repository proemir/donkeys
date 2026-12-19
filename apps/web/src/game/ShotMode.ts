/**
 * Atış gücünün nasıl belirlendiği:
 * - charge: sol tıkı basılı tut, bırakınca atar. Güç = basılı tutma süresi.
 * - distance: tek tık atar. Güç = mouse'un karakterden uzaklığı.
 */
export type ShotMode = 'charge' | 'distance'

export const SHOT_MODES: { id: ShotMode; label: string; hint: string }[] = [
  { id: 'charge', label: 'Basılı tut', hint: 'Tıkı basılı tut, bırakınca atar. Ne kadar uzun tutarsan o kadar güçlü.' },
  { id: 'distance', label: 'Mesafe', hint: 'Tek tık atar. Mouse karakterden ne kadar uzaksa o kadar güçlü.' },
]
