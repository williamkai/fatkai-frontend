import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import type { UseNoteTagShortcutsEditorReturn } from '../composables/useNoteTagShortcutsEditor'
import UserNoteTagShortcutsForm from './UserNoteTagShortcutsForm.vue'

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
  useNoteTagShortcutsEditor: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    hasModule: mocks.hasModule,
  }),
}))

vi.mock('../composables/useNoteTagShortcutsEditor', () => ({
  useNoteTagShortcutsEditor: mocks.useNoteTagShortcutsEditor,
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
        'data-test': 'tag-input',
        value: props.modelValue,
        onInput: (event: Event) => {
          emit('update:modelValue', (event.target as HTMLInputElement).value)
        },
      })
  },
})

function createEditorState(): UseNoteTagShortcutsEditorReturn {
  const editableTags = ref(['讀書', '旅行'])
  return {
    editableTags,
    isSaving: ref(false),
    loadFailed: ref(false),
    ensureLoaded: vi.fn(async (): Promise<void> => undefined),
    loadEditableFromState: vi.fn(),
    addEditableTag: vi.fn((tags: string[], raw: string): string[] | null => {
      const tag = raw.trim()
      return tag ? [...tags, tag] : null
    }),
    saveNoteTagShortcuts: vi.fn(async (): Promise<boolean> => true),
  }
}

function mountForm(state: UseNoteTagShortcutsEditorReturn) {
  mocks.useNoteTagShortcutsEditor.mockReturnValue(state)
  return mount(UserNoteTagShortcutsForm, {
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

describe('UserNoteTagShortcutsForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.hasModule.mockReturnValue(true)
  })

  it('沒有 NOTE Module 時顯示未開通提示，不渲染編輯器', async () => {
    mocks.hasModule.mockReturnValue(false)
    const state = createEditorState()
    const wrapper = mountForm(state)
    await flushPromises()

    expect(mocks.hasModule).toHaveBeenCalledWith(SystemModuleCode.NOTE)
    expect(wrapper.text()).toContain('尚未開通有偏好設定可用的模組')
    expect(wrapper.findComponent(DraggableStub).exists()).toBe(false)
    expect(state.ensureLoaded).toHaveBeenCalledTimes(1)
  })

  it('偏好載入失敗時顯示提示並停用儲存鈕', async () => {
    const state = createEditorState()
    state.loadFailed.value = true
    const wrapper = mountForm(state)
    await flushPromises()

    expect(wrapper.text()).toContain('偏好設定載入失敗')
    expect(findButtonByText(wrapper, '儲存快篩').attributes('disabled')).toBeDefined()
  })

  it('掛載時載入偏好，並支援新增與移除；順序調整交給拖曳（vuedraggable v-model）', async () => {
    const state = createEditorState()
    const wrapper = mountForm(state)
    await flushPromises()

    expect(state.ensureLoaded).toHaveBeenCalledTimes(1)
    expect(state.loadEditableFromState).toHaveBeenCalledTimes(1)

    await wrapper.get('[data-test="tag-input"]').setValue('健身')
    await findButtonByText(wrapper, '新增').trigger('click')
    expect(state.editableTags.value).toEqual(['讀書', '旅行', '健身'])

    await wrapper.findAll('button[aria-label="移除"]')[1]!.trigger('click')
    expect(state.editableTags.value).toEqual(['讀書', '健身'])

    expect(wrapper.findComponent(DraggableStub).props('modelValue')).toEqual(
      state.editableTags.value,
    )
  })

  it('儲存交由 Composable，saving 時按鈕停用', async () => {
    const state = createEditorState()
    const wrapper = mountForm(state)
    await flushPromises()

    await findButtonByText(wrapper, '儲存快篩').trigger('click')
    expect(state.saveNoteTagShortcuts).toHaveBeenCalledWith(['讀書', '旅行'])

    state.isSaving.value = true
    await wrapper.vm.$nextTick()
    expect(findButtonByText(wrapper, '儲存中...').attributes('disabled')).toBeDefined()
  })
})
