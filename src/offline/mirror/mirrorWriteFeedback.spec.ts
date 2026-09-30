import { beforeEach, describe, expect, it, vi } from 'vitest'

import { MIRROR_WRITE_FAILED_MESSAGE, writeMirrorAfterRemoteSuccess } from './mirrorWriteFeedback'

const mocks = vi.hoisted(() => ({ warning: vi.fn() }))

vi.mock('element-plus', () => ({ ElMessage: { warning: mocks.warning } }))

describe('writeMirrorAfterRemoteSuccess', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  it('寫入成功：回傳 true，不提示', async () => {
    await expect(writeMirrorAfterRemoteSuccess(async () => undefined)).resolves.toBe(true)

    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it('寫入 reject：不往外拋，回傳 false 並提示「已儲存、本機稍後同步」（M-013）', async () => {
    const write = vi.fn().mockRejectedValue(new Error('QuotaExceededError'))

    await expect(writeMirrorAfterRemoteSuccess(write)).resolves.toBe(false)

    expect(mocks.warning).toHaveBeenCalledWith(MIRROR_WRITE_FAILED_MESSAGE)
  })
})
