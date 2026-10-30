import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AvailableModule } from '../types'
import type { UseUserModuleReturn } from '../composables/useUserModule'
import UserModuleSquare from './UserModuleSquare.vue'

const mocks = vi.hoisted(() => ({
  useUserModule: vi.fn(),
}))

vi.mock('../composables/useUserModule', () => ({
  useUserModule: mocks.useUserModule,
}))

const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const BaseLoadingStub = defineComponent({
  name: 'BaseLoading',
  props: {
    active: { type: Boolean, required: true },
  },
  setup() {
    return () => h('div')
  },
})

function createModule(overrides: Partial<AvailableModule> = {}): AvailableModule {
  return {
    code: 'DIET_LOG',
    name: '飲食紀錄',
    description: '記錄每日飲食',
    current_status: 'none',
    ...overrides,
  }
}

function createModuleState(modules: AvailableModule[] = []): UseUserModuleReturn {
  return {
    modules: ref(modules),
    isLoadingModules: ref(false),
    applyingModuleCode: ref(null),
    fetchModules: vi.fn(async (): Promise<void> => undefined),
    applyModule: vi.fn(async (): Promise<void> => undefined),
  }
}

function mountSquare(state: UseUserModuleReturn) {
  mocks.useUserModule.mockReturnValue(state)
  return mount(UserModuleSquare, {
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        BaseLoading: BaseLoadingStub,
        ElTag: PassthroughStub,
      },
    },
  })
}

function findButtonByText(
  wrapper: ReturnType<typeof mountSquare>,
  text: string,
): ReturnType<typeof wrapper.get> {
  const button = wrapper.findAll('button').find((item) => item.text() === text)
  if (!button) throw new Error(`Button not found: ${text}`)
  return button
}

describe('UserModuleSquare', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('載入完成且沒有 Module 時顯示明確空狀態', () => {
    const wrapper = mountSquare(createModuleState())

    expect(wrapper.text()).toContain('目前沒有可用的模組')
  })

  it('顯示各 Module 狀態與依賴提示，申請事件交由 Composable', async () => {
    const state = createModuleState([
      createModule(),
      createModule({
        code: 'WORKOUT_LOG',
        name: '健身紀錄',
        current_status: 'pending',
      }),
      createModule({
        code: 'FINANCE',
        name: '財務管理',
        current_status: 'active',
      }),
      createModule({
        code: 'NOTE',
        name: '筆記',
        current_status: 'rejected',
      }),
    ])
    const wrapper = mountSquare(state)

    expect(wrapper.text()).toContain('需另開通體態紀錄')
    expect(wrapper.text()).toContain('申請審核中')
    expect(wrapper.text()).toContain('已擁有此權限')
    expect(wrapper.text()).toContain('申請遭拒')
    expect(wrapper.text()).toContain('重新申請')

    await findButtonByText(wrapper, '立即申請').trigger('click')
    expect(state.applyModule).toHaveBeenCalledWith('DIET_LOG', '飲食紀錄')
  })

  it('任一申請進行中會停用所有可申請按鈕，目標按鈕顯示送出中', async () => {
    const state = createModuleState([
      createModule(),
      createModule({
        code: 'NOTE',
        name: '筆記',
        current_status: 'revoked',
      }),
    ])
    state.applyingModuleCode.value = 'DIET_LOG'
    const wrapper = mountSquare(state)

    expect(findButtonByText(wrapper, '申請送出中…').attributes('disabled')).toBeDefined()
    expect(findButtonByText(wrapper, '重新申請').attributes('disabled')).toBeDefined()
  })
})
