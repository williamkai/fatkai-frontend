import { beforeEach, describe, expect, it, vi } from 'vitest'
import { confirmAndDelete } from './confirmDelete'

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.success,
  },
  ElMessageBox: {
    confirm: mocks.confirm,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

describe('confirmAndDelete', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirm.mockResolvedValue('confirm')
  })

  it('確認且刪除成功時顯示成功訊息，等待 afterSuccess 後回傳 true', async () => {
    const run = vi.fn().mockResolvedValue(undefined)
    const afterSuccess = vi.fn().mockResolvedValue(undefined)

    await expect(
      confirmAndDelete(run, {
        message: '確定刪除此項目？',
        successMessage: '項目已刪除',
        afterSuccess,
        messageBoxOptions: {
          confirmButtonText: '永久刪除',
        },
      }),
    ).resolves.toBe(true)

    expect(mocks.confirm).toHaveBeenCalledWith('確定刪除此項目？', '刪除確認', {
      type: 'warning',
      confirmButtonText: '永久刪除',
      cancelButtonText: '取消',
      center: true,
    })
    expect(run).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledWith('項目已刪除')
    expect(afterSuccess).toHaveBeenCalledTimes(1)
  })

  it('run 回傳 false 時不顯示成功訊息也不執行 afterSuccess', async () => {
    const afterSuccess = vi.fn()

    await expect(
      confirmAndDelete(() => Promise.resolve(false), {
        message: '確定刪除？',
        afterSuccess,
      }),
    ).resolves.toBe(false)

    expect(mocks.success).not.toHaveBeenCalled()
    expect(afterSuccess).not.toHaveBeenCalled()
  })

  it('使用者取消時不執行刪除，也不顯示錯誤', async () => {
    mocks.confirm.mockRejectedValue('cancel')
    const run = vi.fn()

    await expect(
      confirmAndDelete(run, {
        message: '確定刪除？',
      }),
    ).resolves.toBe(false)

    expect(run).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('使用者以右上角關閉時視為取消，不誤報刪除失敗', async () => {
    mocks.confirm.mockRejectedValue('close')
    const run = vi.fn()

    await expect(
      confirmAndDelete(run, {
        message: '確定刪除？',
      }),
    ).resolves.toBe(false)

    expect(run).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('刪除失敗且有 onError 時由呼叫端接手，不重複共用 toast', async () => {
    const error = new Error('Delete failed')
    const onError = vi.fn()

    await expect(
      confirmAndDelete(() => Promise.reject(error), {
        message: '確定刪除？',
        onError,
      }),
    ).resolves.toBe(false)

    expect(onError).toHaveBeenCalledWith(error)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('L-093：async onError 完成後才回傳；onError 自身 reject 時改走共用 toast、不外拋', async () => {
    const error = new Error('Delete failed')
    let recovered = false
    const onError = vi.fn(async () => {
      await Promise.resolve()
      recovered = true
    })

    await confirmAndDelete(() => Promise.reject(error), { message: '確定刪除？', onError })
    expect(recovered).toBe(true)

    const recoveryError = new Error('local write failed')
    await expect(
      confirmAndDelete(() => Promise.reject(error), {
        message: '確定刪除？',
        errorFallback: '刪除失敗',
        onError: () => Promise.reject(recoveryError),
      }),
    ).resolves.toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(recoveryError, '刪除失敗')
  })

  it('刪除失敗且沒有 onError 時交由共用 AppError feedback', async () => {
    const error = new Error('Delete failed')

    await expect(
      confirmAndDelete(() => Promise.reject(error), {
        message: '確定刪除？',
        errorFallback: '刪除這筆資料失敗',
      }),
    ).resolves.toBe(false)

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '刪除這筆資料失敗')
    expect(mocks.success).not.toHaveBeenCalled()
  })
})
