import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { createJob, createOptions, createStyleOption } from '../test/fixtures'
import type { ImageTransformPreset } from '../utils/jobPreset'
import {
  useImageTransformCreate,
  type UseImageTransformCreateReturn,
} from './useImageTransformCreate'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  getOptions: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
}))

vi.mock('../api', () => ({
  imageTransformAPI: { create: mocks.create, getOptions: mocks.getOptions },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, warning: mocks.warning, error: mocks.error },
}))

async function mountCreate(
  preset: ImageTransformPreset | null = null,
): Promise<UseImageTransformCreateReturn> {
  let captured: UseImageTransformCreateReturn | undefined
  mount(
    defineComponent({
      setup() {
        captured = useImageTransformCreate(preset)
        return () => null
      },
    }),
  )
  if (!captured) throw new Error('useImageTransformCreate did not initialize')
  await flushPromises()
  return captured
}

describe('useImageTransformCreate', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
    mocks.getOptions.mockResolvedValue({ result: true, data: createOptions() })
  })

  it('載入選項後預設選第一個風格並套用其預設參數', async () => {
    const state = await mountCreate()

    expect(state.styles.value).toHaveLength(2)
    expect(state.styleId.value).toBe(1)
    expect(state.params.value).toEqual({
      strength: 0.5,
      steps: 25,
      guidance_scale: 7.5,
      seed: null,
    })
  })

  it('切換風格會重設為該風格的預設參數', async () => {
    const state = await mountCreate()
    state.params.value = { ...state.params.value, steps: 40 }

    state.selectStyle(2)

    expect(state.styleId.value).toBe(2)
    expect(state.params.value).toEqual({ strength: 0.6, steps: 30, guidance_scale: 8, seed: 42 })
  })

  it('沒有啟用中的風格時 styleId 為 null，送出不會呼叫 API', async () => {
    mocks.getOptions.mockResolvedValue({ result: true, data: createOptions({ styles: [] }) })
    const state = await mountCreate()
    state.selectFile(new File(['x'], 'a.png', { type: 'image/png' }))

    expect(state.styleId.value).toBeNull()
    expect(await state.submit()).toBeNull()
    expect(mocks.create).not.toHaveBeenCalled()
  })

  it('選項載入失敗標記錯誤，重新載入成功後清除', async () => {
    mocks.getOptions.mockRejectedValueOnce(new Error('network down'))
    const state = await mountCreate()

    expect(state.isOptionsError.value).toBe(true)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledTimes(1)

    await state.fetchOptions()
    expect(state.isOptionsError.value).toBe(false)
    expect(state.styleId.value).toBe(1)
  })

  it('帶入 preset 時套用其風格與參數，超出上下限的值會被夾回範圍', async () => {
    const state = await mountCreate({
      styleId: 2,
      params: { strength: 0.95, steps: 20, guidance_scale: 6, seed: 7 },
    })

    expect(state.styleId.value).toBe(2)
    expect(state.params.value).toEqual({ strength: 0.8, steps: 20, guidance_scale: 6, seed: 7 })
    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it('preset 的風格已停用時提示並改用第一個風格', async () => {
    const state = await mountCreate({
      styleId: 99,
      params: { strength: 0.3, steps: 20, guidance_scale: 6, seed: 7 },
    })

    expect(mocks.warning).toHaveBeenCalledTimes(1)
    expect(state.styleId.value).toBe(1)
    expect(state.params.value.seed).toBeNull()
  })

  it('不支援的格式會被擋下並提示', async () => {
    const state = await mountCreate()
    state.selectFile(new File(['x'], 'a.bmp', { type: 'image/bmp' }))

    expect(state.selectedFile.value).toBeNull()
    expect(mocks.warning).toHaveBeenCalled()
  })

  it('送出成功帶 style_id 與目前參數，回傳 Job 並清空選取', async () => {
    mocks.create.mockResolvedValue({ result: true, data: createJob() })
    const state = await mountCreate()
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    state.selectFile(file)
    state.params.value = { ...state.params.value, seed: 99 }
    expect(state.previewUrl.value).toBe('blob:preview')

    const job = await state.submit()
    await flushPromises()

    // 只送使用者改過的參數，其餘交給後端沿用風格預設
    expect(mocks.create).toHaveBeenCalledWith({
      file: expect.any(File),
      style_id: 1,
      seed: 99,
    })
    expect(job?.status).toBe('pending')
    expect(state.selectedFile.value).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
  })

  it('風格預設超出使用者範圍時表單顯示夾回的值，未修改就不送該參數（避免被 422 擋下）', async () => {
    const outOfRange = createStyleOption({
      defaults: { strength: 0.9, steps: 60, guidance_scale: 15, seed: null },
    })
    mocks.getOptions.mockResolvedValue({
      result: true,
      data: createOptions({ styles: [outOfRange] }),
    })
    mocks.create.mockResolvedValue({ result: true, data: createJob() })
    const state = await mountCreate()
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    state.selectFile(file)

    expect(state.params.value).toEqual({ strength: 0.8, steps: 40, guidance_scale: 12, seed: null })
    await state.submit()
    expect(mocks.create).toHaveBeenLastCalledWith({ file: expect.any(File), style_id: 1 })

    state.selectFile(file)
    state.params.value = { ...state.params.value, steps: 30 }
    await state.submit()
    expect(mocks.create).toHaveBeenLastCalledWith({
      file: expect.any(File),
      style_id: 1,
      steps: 30,
    })
  })

  it('送出失敗交給錯誤回饋並回傳 null', async () => {
    mocks.create.mockRejectedValue(new Error('rate limited'))
    const state = await mountCreate()
    state.selectFile(new File(['x'], 'a.png', { type: 'image/png' }))

    expect(await state.submit()).toBeNull()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalled()
    expect(state.selectedFile.value).not.toBeNull()
  })

  it('風格已停用（404）時重新載入選項', async () => {
    mocks.create.mockRejectedValue(
      new AppError({ message: '風格不存在', code: 'RES_NOT_FOUND', status: 404, handled: false }),
    )
    const state = await mountCreate()
    state.selectFile(new File(['x'], 'a.png', { type: 'image/png' }))

    await state.submit()
    await flushPromises()

    expect(mocks.getOptions).toHaveBeenCalledTimes(2)
  })
})
