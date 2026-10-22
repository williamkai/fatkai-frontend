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

/** 去除浮點雜訊（捨入到 10 位），供比較與最終 HALF_UP 捨入前使用（對照後端 Decimal 精確運算）。 */
export function cleanFloat(value: number): number {
  return roundHalfUp(value, 10)
}

/** number 的最短十進位表示轉成整數係數與小數位數，含科學記號。 */
function decimalParts(value: number): { digits: bigint; places: number } {
  const [coefficient = '0', exponent = '0'] = Math.abs(value).toString().split('e')
  const [integer = '0', fraction = ''] = coefficient.split('.')
  return { digits: BigInt(`${integer}${fraction}`), places: fraction.length - Number(exponent) }
}

/** 先做精確十進位乘除再 HALF_UP；不先產生浮點乘積或份數比例。 */
export function multiplyDivideRoundHalfUp(
  value: number,
  multiplier: number,
  divisor: number,
  places = 2,
): number {
  if (
    ![value, multiplier, divisor].every(Number.isFinite) ||
    divisor === 0 ||
    !Number.isInteger(places)
  ) {
    throw new RangeError('十進位運算需要有限數值、非零除數與整數小數位數')
  }
  const left = decimalParts(value)
  const right = decimalParts(multiplier)
  const denominator = decimalParts(divisor)
  const shift = places + denominator.places - left.places - right.places
  const numerator = left.digits * right.digits * (shift >= 0 ? 10n ** BigInt(shift) : 1n)
  const denominatorDigits = denominator.digits * (shift < 0 ? 10n ** BigInt(-shift) : 1n)
  const quotient = numerator / denominatorDigits
  const remainder = numerator % denominatorDigits
  const rounded = quotient + (remainder * 2n >= denominatorDigits ? 1n : 0n)
  const negative = Math.sign(value) * Math.sign(multiplier) * Math.sign(divisor) < 0
  return Number(`${negative ? '-' : ''}${rounded}e${-places}`)
}

/** 小數乘小數後四捨五入，對齊後端 Decimal 乘法。 */
export function multiplyRoundHalfUp(value: number, multiplier: number, places = 2): number {
  return multiplyDivideRoundHalfUp(value, multiplier, 1, places)
}
