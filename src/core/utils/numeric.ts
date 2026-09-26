/**
 * 對照後端 `app/shared/numeric.py::decimal_round`（ROUND_HALF_UP，四捨五入，非銀行家捨入）。
 * 先依 number 的最短十進位字串做整數運算，避免乘法後的二進位浮點誤差讓十進位半數落到下界。
 */
export function roundHalfUp(value: number, places = 2): number {
  if (!Number.isFinite(value) || value === 0) return value
  if (!Number.isInteger(places)) {
    const factor = 10 ** places
    return (Math.sign(value) * Math.round(Math.abs(value) * factor)) / factor
  }

  const negative = value < 0
  const [coefficient = '0', exponentText = '0'] = Math.abs(value).toString().split('e')
  const [integerPart, fractionalPart = ''] = coefficient.split('.')
  const digits = BigInt(`${integerPart}${fractionalPart}`)
  const decimalPlaces = fractionalPart.length - Number(exponentText)
  const shift = places - decimalPlaces

  let roundedDigits: bigint
  if (shift >= 0) {
    roundedDigits = digits * 10n ** BigInt(shift)
  } else {
    const divisor = 10n ** BigInt(-shift)
    const quotient = digits / divisor
    const remainder = digits % divisor
    roundedDigits = quotient + (remainder * 2n >= divisor ? 1n : 0n)
  }

  const roundedText = roundedDigits.toString()
  const sign = negative ? '-' : ''
  if (places < 0) return Number(`${sign}${roundedText}${'0'.repeat(-places)}`)
  if (places === 0) return Number(`${sign}${roundedText}`)

  const padded = roundedText.padStart(places + 1, '0')
  return Number(`${sign}${padded.slice(0, -places)}.${padded.slice(-places)}`)
}
