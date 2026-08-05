/**
 * 對照後端 `app/shared/numeric.py::decimal_round`（ROUND_HALF_UP，四捨五入，非銀行家捨入）。
 * JS `Math.round` 對負數是「向正無窮捨入」而非「四捨五入後遠離零」，
 * 例如 `Math.round(-2.5) === -2`，但 `decimal_round(Decimal("-2.5"), 0) === -3`，故不能直接用。
 */
export function roundHalfUp(value: number, places = 2): number {
  const factor = 10 ** places
  return (Math.sign(value) * Math.round(Math.abs(value) * factor)) / factor
}
