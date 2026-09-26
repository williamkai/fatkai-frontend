import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createGenerationParams, createImageTransformStyle } from '../test/fixtures'
import {
  useAdminImageTransformStyles,
  type UseAdminImageTransformStylesReturn,
} from './useAdminImageTransformStyles'

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  createStyle: vi.fn(),
  deleteStyle: vi.fn(),
  error: vi.fn(),
  listStyles: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  updateStyle: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  adminImageTransformAPI: {
    createStyle: mocks.createStyle,
    deleteStyle: mocks.deleteStyle,
    listStyles: mocks.listStyles,
    updateStyle: mocks.updateStyle,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success, warning: mocks.warning },
  ElMessageBox: { confirm: mocks.confirm },
}))

async function mountStyles(): Promise<UseAdminImageTransformStylesReturn> {
  let captured: UseAdminImageTransformStylesReturn | null = null
  mount(
    defineComponent({
      setup() {
        captured = useAdminImageTransformStyles()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  if (!captured) throw new Error('useAdminImageTransformStyles did not initialize')
  return captured
}

describe('useAdminImageTransformStyles', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.listStyles.mockResolvedValue({ result: true, data: [createImageTransformStyle()] })
  })

  it('掛載時載入風格列表', async () => {
    const state = await mountStyles()

    expect(state.styles.value).toHaveLength(1)
    expect(state.isLoading.value).toBe(false)
  })

  it('以試跑參數開啟新增表單，編輯表單不影響來源物件', async () => {
    const state = await mountStyles()
    const params = createGenerationParams({ seed: 9 })

    state.openCreate(params)
    state.form.params.loras.push({ file: 'x.safetensors', scale: 1 })

    expect(state.editingId.value).toBeNull()
    expect(state.showDialog.value).toBe(true)
    expect(state.form.params.seed).toBe(9)
    expect(params.loras).toHaveLength(1)
  })

  it('從現有風格複製只帶入生成參數，且與來源物件互不影響', async () => {
    const state = await mountStyles()
    const source = state.styles.value[0]
    if (!source) throw new Error('fixture 應至少有一個風格')

    state.openCreate()
    state.form.name = '新風格'
    state.copyParamsFromStyle(source.id)
    state.form.params.loras.push({ file: 'x.safetensors', scale: 1 })

    expect(state.form.name).toBe('新風格')
    expect(state.form.params.base_model).toBe(source.params.base_model)
    expect(state.form.params.loras).toHaveLength(source.params.loras.length + 1)
  })

  it('新增時送出 code 與完整 params，成功後關閉並重新載入', async () => {
    mocks.createStyle.mockResolvedValue({
      result: true,
      data: createImageTransformStyle({ id: 2 }),
    })
    const state = await mountStyles()
    state.openCreate(createGenerationParams())
    Object.assign(state.form, { code: 'watercolor', name: ' 水彩 ' })

    await state.submitAndClose()

    expect(mocks.createStyle).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'watercolor',
        name: '水彩',
        params: createGenerationParams(),
      }),
    )
    expect(state.showDialog.value).toBe(false)
    expect(mocks.listStyles).toHaveBeenCalledTimes(2)
  })

  it('編輯時不送 code，改用 PATCH', async () => {
    mocks.updateStyle.mockResolvedValue({ result: true, data: createImageTransformStyle() })
    const state = await mountStyles()
    state.openEdit(createImageTransformStyle({ id: 5 }))

    await state.submitAndClose()

    const [id, payload] = mocks.updateStyle.mock.calls[0] as [number, Record<string, unknown>]
    expect(id).toBe(5)
    expect(payload).not.toHaveProperty('code')
    expect(mocks.createStyle).not.toHaveBeenCalled()
  })

  it('同步檢查未過時提示且不呼叫 API', async () => {
    const state = await mountStyles()
    state.openCreate()
    Object.assign(state.form, { code: 'watercolor', name: '水彩' })

    await state.submitAndClose()

    expect(mocks.warning).toHaveBeenCalledWith('請選擇主模型')
    expect(mocks.createStyle).not.toHaveBeenCalled()
    expect(state.showDialog.value).toBe(true)
  })

  it('後端拒絕（如 worker 未上線 409）時交給錯誤回饋並保留表單', async () => {
    mocks.updateStyle.mockRejectedValue(new Error('conflict'))
    const state = await mountStyles()
    state.openEdit(createImageTransformStyle())

    await state.submitAndClose()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledTimes(1)
    expect(state.showDialog.value).toBe(true)
    expect(state.isSaving.value).toBe(false)
  })

  it('切換啟用只送 is_active，成功後就地更新列表', async () => {
    const style = createImageTransformStyle()
    mocks.updateStyle.mockResolvedValue({
      result: true,
      data: createImageTransformStyle({ is_active: false }),
    })
    const state = await mountStyles()

    await state.toggleActive(style, false)

    expect(mocks.updateStyle).toHaveBeenCalledWith(1, { is_active: false })
    expect(state.styles.value[0]?.is_active).toBe(false)
    expect(state.togglingId.value).toBeNull()
  })

  it('刪除先確認，確認後刪除並重新載入', async () => {
    mocks.confirm.mockResolvedValue('confirm')
    mocks.deleteStyle.mockResolvedValue({ result: true, data: true })
    const state = await mountStyles()

    await state.deleteStyle(createImageTransformStyle())

    expect(mocks.confirm).toHaveBeenCalledTimes(1)
    expect(mocks.deleteStyle).toHaveBeenCalledWith(1)
    expect(mocks.success).toHaveBeenCalledWith('風格已刪除')
    expect(mocks.listStyles).toHaveBeenCalledTimes(2)
  })

  it('取消刪除不呼叫 API', async () => {
    mocks.confirm.mockRejectedValue('cancel')
    const state = await mountStyles()

    await state.deleteStyle(createImageTransformStyle())

    expect(mocks.deleteStyle).not.toHaveBeenCalled()
  })
})
