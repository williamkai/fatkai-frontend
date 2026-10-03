import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { useGuideNavigation } from './useGuideNavigation'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  loadGuideNotes: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('@/features/note/composables/usePublicGuideNotes', () => ({
  usePublicGuideNotes: () => ({ loadGuideNotes: mocks.loadGuideNotes }),
}))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error, info: mocks.info } }))

describe('useGuideNavigation', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.loadGuideNotes.mockResolvedValue([])
    mocks.push.mockResolvedValue(undefined)
  })

  it('跳轉例外被接住，只提示一次、清除 pending 並允許重試', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mocks.push.mockRejectedValueOnce(new Error('navigation guard failed'))
    const state = useGuideNavigation()

    await expect(state.navigateToGuide('OVERVIEW', '/guide')).resolves.toBeUndefined()

    expect(mocks.error).toHaveBeenCalledTimes(1)
    expect(mocks.error).toHaveBeenCalledWith('無法開啟導覽，請稍後再試')
    expect(state.pendingType.value).toBeNull()
    await state.navigateToGuide('OVERVIEW', '/guide')
    expect(mocks.push).toHaveBeenCalledTimes(2)
    expect(mocks.error).toHaveBeenCalledTimes(1)
    vi.restoreAllMocks()
  })

  it.each([false, true])('AppError 遵守既有全域提示去重（handled=%s）', async (handled) => {
    mocks.push.mockRejectedValueOnce(
      new AppError({ message: '無法開啟', code: 'RES_NOT_FOUND', status: 404, handled }),
    )
    const state = useGuideNavigation()
    await expect(state.navigateToGuide('OVERVIEW', '/guide')).resolves.toBeUndefined()
    expect(mocks.error).toHaveBeenCalledTimes(handled ? 0 : 1)
    expect(state.pendingType.value).toBeNull()
  })

  it('舊 chunk 例外交給全域整頁復原，這裡不重複提示也不留 rejection', async () => {
    mocks.push.mockRejectedValueOnce(new Error('Failed to fetch dynamically imported module'))
    const state = useGuideNavigation()
    await expect(state.navigateToGuide('OVERVIEW', '/guide')).resolves.toBeUndefined()
    expect(mocks.error).not.toHaveBeenCalled()
    expect(state.pendingType.value).toBeNull()
  })

  it('讀取失敗且沒有備援時不跳轉、不重複提示', async () => {
    mocks.loadGuideNotes.mockResolvedValueOnce(null)
    const state = useGuideNavigation()
    await state.navigateToGuide('OVERVIEW', null)
    expect(mocks.push).not.toHaveBeenCalled()
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.info).not.toHaveBeenCalled()
    expect(state.pendingType.value).toBeNull()
  })

  it('讀取失敗但有備援時仍能開啟內建指南', async () => {
    mocks.loadGuideNotes.mockResolvedValueOnce(null)
    const state = useGuideNavigation()
    await state.navigateToGuide('OVERVIEW', '/guide#guide-module-other')
    expect(mocks.push).toHaveBeenCalledWith('/guide#guide-module-other')
    expect(mocks.error).not.toHaveBeenCalled()
  })

  it('沒有文章與備援時提示撰寫中，並清除 pending', async () => {
    const state = useGuideNavigation()
    await state.navigateToGuide('OVERVIEW', null)
    expect(mocks.info).toHaveBeenCalledTimes(1)
    expect(mocks.push).not.toHaveBeenCalled()
    expect(state.pendingType.value).toBeNull()
  })
})
