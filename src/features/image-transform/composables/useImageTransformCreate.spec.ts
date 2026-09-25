import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createJob } from '../test/fixtures'
import {
  useImageTransformCreate,
  type UseImageTransformCreateReturn,
} from './useImageTransformCreate'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
}))

vi.mock('../api', () => ({ imageTransformAPI: { create: mocks.create } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, warning: mocks.warning, error: mocks.error },
}))

function mountCreate(): UseImageTransformCreateReturn {
  let captured: UseImageTransformCreateReturn | undefined
  mount(
    defineComponent({
      setup() {
        captured = useImageTransformCreate()
        return () => null
      },
    }),
  )
  if (!captured) throw new Error('useImageTransformCreate did not initialize')
  return captured
}

describe('useImageTransformCreate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
  })

  it('不支援的格式會被擋下並提示', () => {
    const state = mountCreate()
    state.selectFile(new File(['x'], 'a.bmp', { type: 'image/bmp' }))

    expect(state.selectedFile.value).toBeNull()
    expect(mocks.warning).toHaveBeenCalled()
  })

  it('送出成功回傳 Job 並清空選取', async () => {
    mocks.create.mockResolvedValue({ result: true, data: createJob() })
    const state = mountCreate()
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    state.selectFile(file)
    expect(state.previewUrl.value).toBe('blob:preview')

    const job = await state.submit()
    await flushPromises()

    expect(mocks.create).toHaveBeenCalledWith({ file, style: 'cartoon' })
    expect(job?.status).toBe('pending')
    expect(state.selectedFile.value).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
  })

  it('送出失敗交給錯誤回饋並回傳 null', async () => {
    mocks.create.mockRejectedValue(new Error('rate limited'))
    const state = mountCreate()
    state.selectFile(new File(['x'], 'a.png', { type: 'image/png' }))

    expect(await state.submit()).toBeNull()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalled()
    expect(state.selectedFile.value).not.toBeNull()
  })
})
