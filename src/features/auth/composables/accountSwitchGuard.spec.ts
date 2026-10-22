import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { abortLoginAfterCancelledAccountSwitch, confirmLocalDataWipe } from './accountSwitchGuard'

const mocks = vi.hoisted(() => ({
  logout: vi.fn(),
  confirm: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
}))

vi.mock('../api', () => ({ authAPI: { logout: mocks.logout } }))

vi.mock('element-plus', () => ({
  ElMessage: { info: mocks.info, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))

describe('accountSwitchGuard（S8）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('confirmLocalDataWipe', () => {
    it('訊息帶入筆數；使用者確認回傳 true', async () => {
      mocks.confirm.mockResolvedValue('confirm')

      await expect(confirmLocalDataWipe({ total: 5 })).resolves.toBe(true)

      expect(mocks.confirm.mock.calls[0]?.[0]).toContain('5 筆')
      expect(mocks.confirm.mock.calls[0]?.[2]).toMatchObject({
        confirmButtonText: '清除並登入',
        cancelButtonText: '取消登入',
        distinguishCancelAndClose: true,
      })
    })

    it.each(['cancel', 'close'])('使用者%s回傳 false', async (action) => {
      mocks.confirm.mockRejectedValue(action)

      await expect(confirmLocalDataWipe({ total: 1 })).resolves.toBe(false)
    })

    it('非使用者操作的例外往外拋，不當成取消', async () => {
      const failure = new Error('boom')
      mocks.confirm.mockRejectedValue(failure)

      await expect(confirmLocalDataWipe({ total: 1 })).rejects.toBe(failure)
    })
  })

  describe('abortLoginAfterCancelledAccountSwitch', () => {
    it('撤銷成功：提示已取消、資料保持不變', async () => {
      mocks.logout.mockResolvedValue({ result: true })

      await expect(abortLoginAfterCancelledAccountSwitch()).resolves.toBe(true)

      expect(mocks.logout).toHaveBeenCalledOnce()
      expect(mocks.info).toHaveBeenCalledWith(expect.stringContaining('已取消登入'))
      expect(mocks.error).not.toHaveBeenCalled()
    })

    it('伺服器回報失敗：明確顯示錯誤，不假裝已取消', async () => {
      mocks.logout.mockResolvedValue({ result: false, message: '暫時無法登出' })

      await expect(abortLoginAfterCancelledAccountSwitch()).resolves.toBe(false)

      expect(mocks.error).toHaveBeenCalledWith('暫時無法登出')
      expect(mocks.info).not.toHaveBeenCalled()
    })

    it('請求 reject（網路／5xx）：不拋出，回傳 false 並顯示失敗訊息（F-C07）', async () => {
      mocks.logout.mockRejectedValue(
        new AppError({ message: '伺服器忙碌', code: 'UNKNOWN', status: 500, handled: false }),
      )

      await expect(abortLoginAfterCancelledAccountSwitch()).resolves.toBe(false)

      expect(mocks.error).toHaveBeenCalledWith('伺服器忙碌')
      expect(mocks.info).not.toHaveBeenCalled()
    })
  })
})
