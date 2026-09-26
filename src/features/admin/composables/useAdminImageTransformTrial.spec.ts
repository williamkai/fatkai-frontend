import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createJob } from '@/features/image-transform/test/fixtures'
import { createGenerationParams } from '../test/fixtures'
import {
  useAdminImageTransformTrial,
  type UseAdminImageTransformTrialReturn,
} from './useAdminImageTransformTrial'

const mocks = vi.hoisted(() => ({
  createTrial: vi.fn(),
  error: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  adminImageTransformAPI: { createTrial: mocks.createTrial },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success, warning: mocks.warning },
}))

function mountTrial(): UseAdminImageTransformTrialReturn {
  let captured: UseAdminImageTransformTrialReturn | null = null
  mount(
    defineComponent({
      setup() {
        captured = useAdminImageTransformTrial()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useAdminImageTransformTrial did not initialize')
  return captured
}

const png = (): File => new File(['x'], 'a.png', { type: 'image/png' })

describe('useAdminImageTransformTrial', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('未選圖或參數不合法時提示且不送出', async () => {
    const state = mountTrial()

    await state.submit()
    expect(mocks.warning).toHaveBeenLastCalledWith('請先選擇圖片')

    state.selectFile(png())
    await state.submit()
    expect(mocks.warning).toHaveBeenLastCalledWith('請選擇主模型')
    expect(mocks.createTrial).not.toHaveBeenCalled()
  })

  it('送出成功記下試跑 Job 與參數快照，保留原圖方便連續比較', async () => {
    const trialJob = createJob({ id: 30, is_trial: true, style: null })
    mocks.createTrial.mockResolvedValue({ result: true, data: trialJob })
    const state = mountTrial()
    const file = png()
    state.selectFile(file)
    state.params.value = createGenerationParams({ prompt: '  anime style  ' })

    await state.submit()
    await flushPromises()

    const expected = createGenerationParams({ prompt: 'anime style' })
    expect(mocks.createTrial).toHaveBeenCalledWith(file, expected)
    expect(state.trialJob.value?.id).toBe(30)
    expect(state.lastTrialParams.value).toEqual(expected)
    expect(state.selectedFile.value).toBe(file)
  })

  it('送出失敗交給錯誤回饋，不覆蓋上一次的試跑', async () => {
    mocks.createTrial.mockRejectedValue(new Error('worker offline'))
    const state = mountTrial()
    state.selectFile(png())
    state.params.value = createGenerationParams()

    await state.submit()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledTimes(1)
    expect(state.trialJob.value).toBeNull()
    expect(state.isSubmitting.value).toBe(false)
  })
})
