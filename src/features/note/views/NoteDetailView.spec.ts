import { mount, type VueWrapper } from '@vue/test-utils'
import { computed, defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseNoteDetailPageFlowReturn } from '../composables/useNoteDetailPageFlow'
import { createNoteRead } from '../test/fixtures'
import NoteDetailView from './NoteDetailView.vue'

const mocks = vi.hoisted(() => ({
  confirmDelete: vi.fn(),
  goBack: vi.fn(),
  goToEdit: vi.fn(),
  handleTocJump: vi.fn(),
  useNoteDetailPageFlow: vi.fn(),
}))

vi.mock('../composables/useNoteDetailPageFlow', () => ({
  useNoteDetailPageFlow: mocks.useNoteDetailPageFlow,
}))

const SidebarStub = defineComponent({
  name: 'NoteDetailSidebar',
  props: {
    toc: { type: Array, required: true },
  },
  emits: ['jump', 'goback', 'edit', 'delete'],
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'sidebar-back', onClick: () => emit('goback') }),
        h('button', { 'data-test': 'sidebar-edit', onClick: () => emit('edit') }),
        h('button', { 'data-test': 'sidebar-delete', onClick: () => emit('delete') }),
        h('button', {
          'data-test': 'sidebar-jump',
          onClick: () =>
            emit('jump', {
              id: 0,
              level: 1,
              text: '標題',
              hasChildren: false,
              parentId: null,
            }),
        }),
      ])
  },
})

function createState(): UseNoteDetailPageFlowReturn {
  const note = ref(createNoteRead({ visibility: 'public' }))
  return {
    confirmDelete: mocks.confirmDelete,
    goBack: mocks.goBack,
    goToEdit: mocks.goToEdit,
    handleTocJump: mocks.handleTocJump,
    setRenderedHeadings: vi.fn(),
    isLoading: ref(false),
    loadError: ref(null),
    note,
    toc: ref([{ level: 1, text: '標題' }]),
    visibilityLabel: computed(() => (note.value ? '公開' : '')),
    visibilityBadgeClass: computed(() => ''),
    visibilityHint: computed(() => ''),
  }
}

function mountView(state: UseNoteDetailPageFlowReturn): VueWrapper {
  mocks.useNoteDetailPageFlow.mockReturnValue(state)
  return mount(NoteDetailView, {
    global: {
      stubs: {
        BaseEmptyState: defineComponent({
          props: ['title', 'description'],
          template: '<div data-test="load-error">{{ title }} {{ description }}</div>',
        }),
        BaseLoading: true,
        ElIcon: defineComponent({ template: '<span><slot /></span>' }),
        IEpBack: true,
        IEpCalendar: true,
        NoteDetailSidebar: SidebarStub,
        VditorPreview: defineComponent({
          props: ['content'],
          template: '<div data-test="preview">{{ content }}</div>',
        }),
      },
    },
  })
}

describe('NoteDetailView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirmDelete.mockResolvedValue(undefined)
  })

  it('載入失敗顯示可理解錯誤與返回操作，不渲染 preview', async () => {
    const state = createState()
    state.note.value = null
    state.loadError.value = '筆記不存在或無權限'
    const wrapper = mountView(state)

    expect(wrapper.get('[data-test="load-error"]').text()).toContain('筆記不存在或無權限')
    expect(wrapper.find('[data-test="preview"]').exists()).toBe(false)

    const backButtons = wrapper
      .findAll('button')
      .filter((button) => button.text().includes('返回筆記列表'))
    await backButtons[0]!.trigger('click')
    await backButtons[1]!.trigger('click')
    expect(state.goBack).toHaveBeenCalledTimes(2)
  })

  it('null tags 不阻斷筆記內容顯示', () => {
    const state = createState()
    state.note.value = createNoteRead({ tags: null })
    const wrapper = mountView(state)
    expect(wrapper.text()).toContain('測試筆記')
    expect(wrapper.get('[data-test="preview"]').text()).toBe(state.note.value.content)
    expect(wrapper.text()).not.toContain('#Vue')
  })

  it('載入成功顯示標題、visibility、tags、preview 與 sidebar', () => {
    const state = createState()
    const wrapper = mountView(state)

    expect(wrapper.text()).toContain('測試筆記')
    expect(wrapper.text()).toContain('公開')
    expect(wrapper.text()).toContain('#測試')
    expect(wrapper.get('[data-test="preview"]').text()).toContain('# 標題')
    expect(wrapper.getComponent(SidebarStub).props('toc')).toEqual(state.toc.value)
  })

  it('sidebar 四種 action 全部委派 page flow', async () => {
    const state = createState()
    const wrapper = mountView(state)

    await wrapper.get('[data-test="sidebar-back"]').trigger('click')
    await wrapper.get('[data-test="sidebar-edit"]').trigger('click')
    await wrapper.get('[data-test="sidebar-delete"]').trigger('click')
    await wrapper.get('[data-test="sidebar-jump"]').trigger('click')

    expect(state.goBack).toHaveBeenCalledTimes(1)
    expect(state.goToEdit).toHaveBeenCalledTimes(1)
    expect(state.confirmDelete).toHaveBeenCalledTimes(1)
    expect(state.handleTocJump).toHaveBeenCalledWith(expect.objectContaining({ id: 0 }))
  })
})
