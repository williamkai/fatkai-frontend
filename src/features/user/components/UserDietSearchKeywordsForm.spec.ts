import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import type { UseDietSearchKeywordsEditorReturn } from '../composables/useDietSearchKeywordsEditor'
import UserDietSearchKeywordsForm from './UserDietSearchKeywordsForm.vue'

/** 拖曳排序的實際互動交給 vuedraggable（SortableJS）本身，測試只需驗證資料流：依 modelValue 渲染 #item slot。 */
const DraggableStub = defineComponent({
  props: {
    modelValue: { type: Array as () => string[], default: () => [] },
  },
  emits: ['update:modelValue'],
  setup(props, { slots }) {
    return () =>
      h(
        'div',
        props.modelValue.map((element, index) => slots.item?.({ element, index })),
      )
  },
})

const mocks = vi.hoisted(() => ({
  hasModule: vi.fn(),
  useDietSearchKeywordsEditor: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    hasModule: mocks.hasModule,
  }),
}))

vi.mock('../composables/useDietSearchKeywordsEditor', () => ({
  useDietSearchKeywordsEditor: mocks.useDietSearchKeywordsEditor,
}))

const ElInputStub = defineComponent({
  name: 'ElInput',
  props: {
    modelValue: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h('input', {
        'data-test': 'keyword-input',
        value: props.modelValue,
        onInput: (event: Event) => {
          emit('update:modelValue', (event.target as HTMLInputElement).value)
        },
      })
  },
})

function createEditorState(): UseDietSearchKeywordsEditorReturn {
  const editableKeywords = ref(['全家', '乳清'])
  return {
    editableKeywords,
    isSaving: ref(false),
    loadFailed: ref(false),
    ensureLoaded: vi.fn(async (): Promise<void> => undefined),
    loadEditableFromState: vi.fn(),
    addEditableKeyword: vi.fn((keywords: string[], raw: string): string[] | null => {
      const keyword = raw.trim()
      return keyword ? [...keywords, keyword] : null
    }),
    saveDietSearchKeywords: vi.fn(async (): Promise<boolean> => true),
    clearDietSearchKeywords: vi.fn(async (): Promise<boolean> => true),
  }
}

function mountForm(state: UseDietSearchKeywordsEditorReturn) {
  mocks.useDietSearchKeywordsEditor.mockReturnValue(state)
  return mount(UserDietSearchKeywordsForm, {
    global: {
      stubs: {
        ElIcon: true,
        ElInput: ElInputStub,
        draggable: DraggableStub,
        IEpRank: true,
        IEpClose: true,
      },
    },
  })
}

function findButtonByText(
  wrapper: ReturnType<typeof mountForm>,
  text: string,
): ReturnType<typeof wrapper.get> {
  const button = wrapper.findAll('button').find((item) => item.text() === text)
  if (!button) throw new Error(`Button not found: ${text}`)
  return button
}

describe('UserDietSearchKeywordsForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.hasModule.mockReturnValue(true)
  })

  it('沒有 DIET_LOG Module 時顯示未開通提示，不渲染編輯器', async () => {
    mocks.hasModule.mockReturnValue(false)
    const state = createEditorState()
    const wrapper = mountForm(state)
    await flushPromises()

    expect(mocks.hasModule).toHaveBeenCalledWith(SystemModuleCode.DIET_LOG)
    expect(wrapper.text()).toContain('尚未開通有偏好設定可用的模組')
    expect(wrapper.findComponent(DraggableStub).exists()).toBe(false)
    expect(state.ensureLoaded).toHaveBeenCalledTimes(1)
  })

  it('掛載時載入偏好，並支援新增與移除；順序調整交給拖曳（vuedraggable v-model）', async () => {
    const state = createEditorState()
    const wrapper = mountForm(state)
    await flushPromises()

    expect(state.ensureLoaded).toHaveBeenCalledTimes(1)
    expect(state.loadEditableFromState).toHaveBeenCalledTimes(1)

    await wrapper.get('[data-test="keyword-input"]').setValue('雞胸肉')
    await findButtonByText(wrapper, '新增').trigger('click')
    expect(state.editableKeywords.value).toEqual(['全家', '乳清', '雞胸肉'])

    await wrapper.findAll('button[aria-label="移除"]')[1]!.trigger('click')
    expect(state.editableKeywords.value).toEqual(['全家', '雞胸肉'])

    expect(wrapper.findComponent(DraggableStub).props('modelValue')).toEqual(
      state.editableKeywords.value,
    )
  })

  it('儲存與恢復預設交由 Composable，saving 時兩個按鈕都停用', async () => {
    const state = createEditorState()
    const wrapper = mountForm(state)
    await flushPromises()

    await findButtonByText(wrapper, '儲存捷徑').trigger('click')
    await findButtonByText(wrapper, '恢復預設').trigger('click')

    expect(state.saveDietSearchKeywords).toHaveBeenCalledWith(['全家', '乳清'])
    expect(state.clearDietSearchKeywords).toHaveBeenCalledTimes(1)

    state.isSaving.value = true
    await wrapper.vm.$nextTick()
    expect(findButtonByText(wrapper, '儲存中...').attributes('disabled')).toBeDefined()
    expect(findButtonByText(wrapper, '恢復預設').attributes('disabled')).toBeDefined()
  })
})
