import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import { useCoachingAccess, type UseCoachingAccessReturn } from './useCoachingAccess'

const mocks = vi.hoisted(() => ({ hasModule: vi.fn(), applyModule: vi.fn() }))

vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ hasModule: mocks.hasModule }) }))
vi.mock('@/features/user/composables/useUserModule', () => ({
  useUserModule: () => ({
    modules,
    isLoadingModules: ref(false),
    applyingModuleCode: ref(null),
    applyModule: mocks.applyModule,
  }),
}))

const modules = ref([
  { code: 'FITNESS_COACHING', name: '教練工具模組', description: null, current_status: 'pending' },
])

function mountAccess(): { state: UseCoachingAccessReturn; unmount: () => void } {
  let captured: UseCoachingAccessReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useCoachingAccess()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useCoachingAccess did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useCoachingAccess', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('教練身分由 Module 決定', () => {
    mocks.hasModule.mockReturnValue(true)
    const { state, unmount } = mountAccess()
    expect(state.isCoach.value).toBe(true)
    expect(mocks.hasModule).toHaveBeenCalledWith(SystemModuleCode.FITNESS_COACHING)
    unmount()
  })

  it('未開通時回報申請狀態，申請沿用既有模組申請流程', async () => {
    mocks.hasModule.mockReturnValue(false)
    const { state, unmount } = mountAccess()
    expect(state.isCoach.value).toBe(false)
    expect(state.applyStatus.value).toBe('pending')

    await state.applyForCoach()
    expect(mocks.applyModule).toHaveBeenCalledWith('FITNESS_COACHING', '教練工具模組')
    unmount()
  })
})
