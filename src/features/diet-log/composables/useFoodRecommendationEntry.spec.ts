import { reactive } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import { useFoodRecommendationEntry } from './useFoodRecommendationEntry'

const mocks = vi.hoisted(() => ({
  useAuthStore: vi.fn<() => { hasModule: (module: SystemModuleCode) => boolean }>(),
}))
vi.mock('@/stores/auth', () => ({ useAuthStore: mocks.useAuthStore }))

afterEach(() => vi.clearAllMocks())

describe('useFoodRecommendationEntry', () => {
  it('依推薦模組權限顯示入口，權限增減時立即更新', () => {
    const state = reactive<{ modules: SystemModuleCode[] }>({
      modules: [SystemModuleCode.DIET_LOG],
    })
    const hasModule = vi.fn((module: SystemModuleCode): boolean => state.modules.includes(module))
    mocks.useAuthStore.mockReturnValue({ hasModule })
    const { canRecommend } = useFoodRecommendationEntry()

    expect(canRecommend.value).toBe(false)
    expect(hasModule).toHaveBeenCalledWith(SystemModuleCode.FOOD_RECOMMENDATION)

    state.modules.push(SystemModuleCode.FOOD_RECOMMENDATION)
    expect(canRecommend.value).toBe(true)

    state.modules = []
    expect(canRecommend.value).toBe(false)
  })
})
