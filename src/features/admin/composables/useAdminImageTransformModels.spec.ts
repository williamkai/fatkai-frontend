import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createModelInventory } from '../test/fixtures'
import {
  useAdminImageTransformModels,
  type UseAdminImageTransformModelsReturn,
} from './useAdminImageTransformModels'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  listModels: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('../api', () => ({
  adminImageTransformAPI: { listModels: mocks.listModels },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error },
}))

async function mountModels(): Promise<UseAdminImageTransformModelsReturn> {
  let captured: UseAdminImageTransformModelsReturn | null = null
  mount(
    defineComponent({
      setup() {
        captured = useAdminImageTransformModels()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  if (!captured) throw new Error('useAdminImageTransformModels did not initialize')
  return captured
}

describe('useAdminImageTransformModels', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('只提供 SD 1.5 的 checkpoint 與 LoRA', async () => {
    mocks.listModels.mockResolvedValue({ result: true, data: createModelInventory() })
    const state = await mountModels()

    expect(state.checkpoints.value.map((m) => m.filename)).toEqual(['anything-v5.safetensors'])
    expect(state.loras.value.map((m) => m.filename)).toEqual(['flat-color.safetensors'])
    expect(state.isWorkerOffline.value).toBe(false)
  })

  it('worker 未上線時標記離線', async () => {
    mocks.listModels.mockResolvedValue({
      result: true,
      data: createModelInventory({ worker_online: false, updated_at: null, models: [] }),
    })
    const state = await mountModels()

    expect(state.isWorkerOffline.value).toBe(true)
    expect(state.checkpoints.value).toEqual([])
  })

  it('載入失敗不誤報離線，交給錯誤回饋', async () => {
    mocks.listModels.mockRejectedValue(new Error('network down'))
    const state = await mountModels()

    expect(state.isWorkerOffline.value).toBe(false)
    expect(state.isLoading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledTimes(1)
  })
})
