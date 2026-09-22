import { mount, type VueWrapper } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseNoteEditFlowReturn } from '../composables/useNoteEditFlow'
import NoteEditView from './NoteEditView.vue'

const mocks = vi.hoisted(() => ({
  goBack: vi.fn(),
  handleSave: vi.fn(),
  setUploadPending: vi.fn(),
  useNoteEditFlow: vi.fn(),
}))

vi.mock('../composables/useNoteEditFlow', () => ({
  useNoteEditFlow: mocks.useNoteEditFlow,
}))

const InputStub = defineComponent({
  inheritAttrs: false,
  props: {
    modelValue: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit }) {
    return () =>
      h('input', {
        ...attrs,
        value: props.modelValue,
        onInput: (event: Event) => {
          emit('update:modelValue', (event.target as HTMLInputElement).value)
        },
      })
  },
})

const VditorEditorStub = defineComponent({
  emits: ['upload-pending-change', 'update:modelValue'],
  setup(_, { emit }) {
    return () =>
      h(
        'button',
        {
          'data-test': 'upload-pending',
          onClick: () => emit('upload-pending-change', true),
        },
        'editor',
      )
  },
})

function createState(editMode = false): UseNoteEditFlowReturn {
  return {
    form: reactive({
      title: '',
      content: '',
      tags: '',
      visibility: 'private',
    }),
    goBack: mocks.goBack,
    handleSave: mocks.handleSave,
    isEditMode: computed(() => editMode),
    isLoading: ref(false),
    isReady: ref(true),
    isSaving: ref(false),
    isUploadPending: ref(false),
    currentVisibilityState: ref('private'),
    setUploadPending: mocks.setUploadPending,
  }
}

function mountView(state: UseNoteEditFlowReturn): VueWrapper {
  mocks.useNoteEditFlow.mockReturnValue(state)
  return mount(NoteEditView, {
    global: {
      stubs: {
        BaseCard: defineComponent({ template: '<div><slot /></div>' }),
        BaseLoading: true,
        ElIcon: defineComponent({ template: '<span><slot /></span>' }),
        ElInput: InputStub,
        ElRadio: defineComponent({
          props: ['value'],
          template: '<label><slot /></label>',
        }),
        ElRadioGroup: defineComponent({
          inheritAttrs: false,
          props: ['modelValue'],
          emits: ['update:modelValue'],
          template: '<div v-bind="$attrs"><slot /></div>',
        }),
        IEpClose: true,
        IEpEditPen: true,
        IEpView: true,
        VditorEditor: VditorEditorStub,
      },
    },
  })
}

describe('NoteEditView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.handleSave.mockResolvedValue(undefined)
  })

  it('新增模式表單 label／input 關聯完整，按鈕委派返回與儲存', async () => {
    const state = createState(false)
    const wrapper = mountView(state)
    const titleInput = wrapper.get('#note-title')
    const tagsInput = wrapper.get('#note-tags')

    expect(titleInput.attributes('name')).toBe('title')
    expect(wrapper.get('label[for="note-title"]').text()).toBe('筆記標題')
    expect(tagsInput.attributes('name')).toBe('tags')
    expect(wrapper.get('label[for="note-tags"]').text()).toContain('Tags')
    const buttons = wrapper.findAll('button')
    expect(wrapper.find('[aria-label="筆記可見性"]').exists()).toBe(true)
    expect(buttons.some((button) => button.text().includes('發佈靈感'))).toBe(true)

    await buttons.find((button) => button.text().includes('放棄更改'))!.trigger('click')
    await buttons.find((button) => button.text().includes('發佈靈感'))!.trigger('click')

    expect(state.goBack).toHaveBeenCalledTimes(1)
    expect(state.handleSave).toHaveBeenCalledTimes(1)
  })

  it('編輯模式顯示儲存更新；saving／upload pending 期間停用操作並顯示狀態', async () => {
    const state = createState(true)
    state.isSaving.value = true
    const wrapper = mountView(state)

    expect(wrapper.text()).toContain('同步中...')
    expect(
      wrapper.findAll('button').filter((button) => button.attributes('disabled') !== undefined),
    ).toHaveLength(3)
    expect(wrapper.text()).toContain('儲存更新')

    state.isSaving.value = false
    state.isUploadPending.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('圖片上傳中...')
    expect(
      wrapper.findAll('button').filter((button) => button.attributes('disabled') !== undefined),
    ).toHaveLength(3)
  })

  it('Vditor upload pending event 委派 flow，輸入框更新 reactive form', async () => {
    const state = createState()
    const wrapper = mountView(state)

    await wrapper.get('#note-title').setValue('新標題')
    await wrapper.get('#note-tags').setValue('Vue, 測試')
    await wrapper.get('[data-test="upload-pending"]').trigger('click')

    expect(state.form.title).toBe('新標題')
    expect(state.form.tags).toBe('Vue, 測試')
    expect(state.setUploadPending).toHaveBeenCalledWith(true)
  })
})
