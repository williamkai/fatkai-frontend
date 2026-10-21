import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useBlocklistNavigation } from './useBlocklistNavigation'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  confirm: vi.fn(),
}))

vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('element-plus', () => ({ ElMessageBox: { confirm: mocks.confirm } }))

describe('useBlocklistNavigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.push.mockResolvedValue(undefined)
  })

  it('沒有待處理內容時也會詢問，確認後才前往黑名單頁', async () => {
    mocks.confirm.mockResolvedValue('confirm')
    const { goToBlocklist } = useBlocklistNavigation(() => false)

    expect(await goToBlocklist()).toBe(true)
    expect(mocks.confirm).toHaveBeenCalledOnce()
    expect(mocks.push).toHaveBeenCalledWith({ name: 'FoodRecommendationBlocklist' })
  })

  it('有已選食物或標記時先詢問，確認後才換頁', async () => {
    mocks.confirm.mockResolvedValue('confirm')
    const { goToBlocklist } = useBlocklistNavigation(() => true)

    expect(await goToBlocklist()).toBe(true)
    expect(mocks.confirm).toHaveBeenCalled()
    expect(mocks.push).toHaveBeenCalledOnce()
  })

  it('取消或關閉詢問時留在原頁', async () => {
    mocks.confirm.mockRejectedValueOnce('cancel')
    const { goToBlocklist } = useBlocklistNavigation(() => true)

    expect(await goToBlocklist()).toBe(false)
    expect(mocks.push).not.toHaveBeenCalled()
  })
})
