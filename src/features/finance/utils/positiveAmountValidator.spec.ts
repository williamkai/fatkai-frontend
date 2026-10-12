import { describe, expect, it, vi } from 'vitest'
import {
  FINANCE_AMOUNT_MAX,
  createAmountFormatValidator,
  createPositiveAmountValidator,
  parseFinanceAmount,
} from './positiveAmountValidator'

type Validator = (rule: unknown, value: never, callback: (e?: Error) => void) => void

function run(validator: unknown, value: unknown): Error | undefined {
  const callback = vi.fn<(e?: Error) => void>()
  ;(validator as Validator)({}, value as never, callback)
  expect(callback).toHaveBeenCalledTimes(1)
  return callback.mock.calls[0]?.[0]
}

describe('parseFinanceAmount', () => {
  it.each([
    ['0', 0],
    ['100', 100],
    ['10.5', 10.5],
    ['10.05', 10.05],
    [' 12 ', 12],
    [25, 25],
  ])('接受 %s', (input, expected) => {
    expect(parseFinanceAmount(input)).toBe(expected)
  })

  it.each([
    '',
    'abc',
    '1,000',
    'Infinity',
    '1e999',
    '1e3',
    '0x10',
    '10.005',
    '-5',
    '.5',
    '5.',
    NaN,
    Infinity,
  ])('拒絕 %s', (input) => {
    expect(parseFinanceAmount(input as string | number)).toBeNull()
  })

  it('null／undefined 回傳 null', () => {
    expect(parseFinanceAmount(null)).toBeNull()
    expect(parseFinanceAmount(undefined)).toBeNull()
  })

  it('上限含邊界：等於上限通過，超過即拒絕（含負向）', () => {
    expect(FINANCE_AMOUNT_MAX).toBe(999999999999.99)
    expect(parseFinanceAmount('999999999999.99')).toBe(FINANCE_AMOUNT_MAX)
    expect(parseFinanceAmount('1000000000000')).toBeNull()
    expect(parseFinanceAmount('-999999999999.99', { allowNegative: true })).toBe(
      -FINANCE_AMOUNT_MAX,
    )
    expect(parseFinanceAmount('-1000000000000', { allowNegative: true })).toBeNull()
  })

  it('allowNegative 接受負數但仍拒絕非法格式', () => {
    expect(parseFinanceAmount('-5.25', { allowNegative: true })).toBe(-5.25)
    expect(parseFinanceAmount('-1,000', { allowNegative: true })).toBeNull()
  })
})

describe('createPositiveAmountValidator', () => {
  const validator = createPositiveAmountValidator('金額須大於 0')

  it('正數通過', () => {
    expect(run(validator, '100.5')).toBeUndefined()
  })

  it.each(['0', '-1', 'abc', '', 'Infinity', '1e999', '1e3', '0x10', '10.005', '1,000'])(
    '拒絕 %s',
    (value) => {
      expect(run(validator, value)?.message).toBe('金額須大於 0')
    },
  )

  it('超過上限被拒絕', () => {
    expect(run(validator, '1000000000000')?.message).toBe('金額須大於 0')
  })

  it('allowEmpty 時空字串與 undefined 視為合法，其餘仍檢查', () => {
    const optional = createPositiveAmountValidator('x', { allowEmpty: true })
    expect(run(optional, '')).toBeUndefined()
    expect(run(optional, undefined)).toBeUndefined()
    expect(run(optional, '0')?.message).toBe('x')
    expect(run(optional, 'abc')?.message).toBe('x')
  })

  it('未設 allowEmpty 時 undefined 被拒絕', () => {
    expect(run(validator, undefined)?.message).toBe('金額須大於 0')
  })
})

describe('createAmountFormatValidator', () => {
  it('0 與合法小數通過；千分位、科學記號、3 位小數被拒', () => {
    const validator = createAmountFormatValidator('格式錯誤')
    expect(run(validator, '0')).toBeUndefined()
    expect(run(validator, '1000.25')).toBeUndefined()
    expect(run(validator, '1,000')?.message).toBe('格式錯誤')
    expect(run(validator, '1e3')?.message).toBe('格式錯誤')
    expect(run(validator, '1.005')?.message).toBe('格式錯誤')
    expect(run(validator, '-1')?.message).toBe('格式錯誤')
    expect(run(validator, '')?.message).toBe('格式錯誤')
  })

  it('allowNegative 接受負數；allowEmpty 接受空值與 null', () => {
    const validator = createAmountFormatValidator('x', { allowEmpty: true, allowNegative: true })
    expect(run(validator, '-10')).toBeUndefined()
    expect(run(validator, '')).toBeUndefined()
    expect(run(validator, null)).toBeUndefined()
    expect(run(validator, 'abc')?.message).toBe('x')
  })
})
