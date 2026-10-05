import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addExerciseToContent } from '../utils/trainingContent'
import { useTemplateForm, type UseTemplateFormReturn } from './useTemplateForm'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  error: vi.fn(),
  getById: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  trainingTemplateAPI: { create: mocks.create, getById: mocks.getById, update: mocks.update },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success, warning: mocks.warning },
}))

const bench = { id: 10, name: '臥推', part: '胸', is_public: true, parent_id: null }

function mountForm(): { state: UseTemplateFormReturn; unmount: () => void } {
  let captured: UseTemplateFormReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useTemplateForm()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useTemplateForm did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useTemplateForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('空內容不能儲存', async () => {
    const { state, unmount } = mountForm()
    expect(await state.save()).toBe(false)
    expect(mocks.create).not.toHaveBeenCalled()
    unmount()
  })

  it('新增時 POST 內容', async () => {
    mocks.create.mockResolvedValue({ result: true, data: { id: 1 } })
    const { state, unmount } = mountForm()
    state.startCreate()
    state.content.value.title = '推日'
    addExerciseToContent(state.content.value, bench)

    expect(await state.save()).toBe(true)
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '推日',
        sets: [expect.objectContaining({ exercise_id: 10 })],
      }),
    )
    unmount()
  })

  it('編輯時載入現有內容，儲存帶 expected_version', async () => {
    mocks.getById.mockResolvedValue({
      result: true,
      data: { id: 7, version: 4, title: '拉日', note: null, sets: [] },
    })
    mocks.update.mockResolvedValue({ result: true, data: { id: 7 } })
    const { state, unmount } = mountForm()

    expect(await state.startEdit(7)).toBe(true)
    expect(state.editingId.value).toBe(7)
    expect(await state.save()).toBe(true)
    expect(mocks.update).toHaveBeenCalledWith(7, expect.objectContaining({ expected_version: 4 }))
    unmount()
  })

  it('動作已無法使用時拒絕儲存', async () => {
    const { state, unmount } = mountForm()
    state.startCreate()
    addExerciseToContent(state.content.value, bench)
    state.content.value.exercises[0]!.unavailable = true

    expect(await state.save()).toBe(false)
    expect(mocks.create).not.toHaveBeenCalled()
    unmount()
  })
})
