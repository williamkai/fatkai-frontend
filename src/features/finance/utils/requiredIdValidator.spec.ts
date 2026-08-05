import { describe, expect, it, vi } from 'vitest'
import { createRequiredIdValidator } from './requiredIdValidator'

describe('createRequiredIdValidator', () => {
  it('值為 0（未選擇的哨兵值）時回報錯誤', () => {
    const validator = createRequiredIdValidator('請選擇帳戶')
    const callback = vi.fn()

    validator({}, 0, callback, {}, {})

    expect(callback).toHaveBeenCalledWith(expect.objectContaining({ message: '請選擇帳戶' }))
  })

  it('值為正整數（真正的伺服器 id）時通過', () => {
    const validator = createRequiredIdValidator('請選擇帳戶')
    const callback = vi.fn()

    validator({}, 7, callback, {}, {})

    expect(callback).toHaveBeenCalledWith()
  })

  it('值為負數（Local-Only 模式的合成 id，見 localIdFromClientUuid）時通過', () => {
    const validator = createRequiredIdValidator('請選擇帳戶')
    const callback = vi.fn()

    validator({}, -493827442, callback, {}, {})

    expect(callback).toHaveBeenCalledWith()
  })
})
