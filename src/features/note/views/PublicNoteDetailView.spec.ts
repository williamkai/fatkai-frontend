import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UsePublicNoteDetailPageFlowReturn } from '../composables/usePublicNoteDetailPageFlow'
import { createPublicNoteRead } from '../test/fixtures'
import PublicNoteDetailView from './PublicNoteDetailView.vue'

const mocks = vi.hoisted(() => ({
  goBack: vi.fn(),
  handleTocJump: vi.fn(),
  usePublicNoteDetailPageFlow: vi.fn(),
  usePageSeo: vi.fn(),
}))

vi.mock('../composables/usePublicNoteDetailPageFlow', () => ({
  usePublicNoteDetailPageFlow: mocks.usePublicNoteDetailPageFlow,
}))

vi.mock('@/seo/usePageSeo', () => ({ usePageSeo: mocks.usePageSeo }))

const SidebarStub = defineComponent({
  name: 'NoteDetailSidebar',
  props: {
    showEditActions: { type: Boolean, default: true },
    toc: { type: Array, required: true },
  },
  emits: ['jump', 'goback'],
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'public-back', onClick: () => emit('goback') }),
        h('button', {
          'data-test': 'public-jump',
          onClick: () =>
            emit('jump', {
              id: 1,
              level: 2,
              text: '公開標題',
              hasChildren: false,
              parentId: null,
            }),
        }),
      ])
  },
})

function createState(): UsePublicNoteDetailPageFlowReturn {
  return {
    goBack: mocks.goBack,
    handleTocJump: mocks.handleTocJump,
    setRenderedHeadings: vi.fn(),
    isLoading: ref(false),
    note: ref(createPublicNoteRead()),
    toc: ref([{ level: 2, text: '公開標題' }]),
  }
}

function mountView(state: UsePublicNoteDetailPageFlowReturn): VueWrapper {
  mocks.usePublicNoteDetailPageFlow.mockReturnValue(state)
  return mount(PublicNoteDetailView, {
    global: {
      stubs: {
        BaseLoading: true,
        ElIcon: defineComponent({ template: '<span><slot /></span>' }),
        IEpBack: true,
        IEpCalendar: true,
        NoteDetailSidebar: SidebarStub,
        VditorPreview: defineComponent({
          props: ['content'],
          template: '<div data-test="public-preview">{{ content }}</div>',
        }),
      },
    },
  })
}

describe('PublicNoteDetailView', () => {
  it('L-047：以文章標題與內文摘要覆蓋頁面 SEO，未載入時回到路由預設', () => {
    const state = createState()
    state.note.value = createPublicNoteRead({
      title: '我的文章',
      content: '# 標題\n\n這是 **內文** 第一段',
    })
    mountView(state)

    const options = mocks.usePageSeo.mock.calls[0]?.[0] as {
      title: () => string | undefined
      description: () => string | undefined
    }
    expect(options.title()).toBe('我的文章')
    expect(options.description()).toBe('標題 這是 內文 第一段')

    state.note.value = null
    expect(options.title()).toBeUndefined()
    expect(options.description()).toBeUndefined()
  })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('顯示公開文章、作者、tags 與 Markdown preview，sidebar 隱藏編輯操作', () => {
    const state = createState()
    const wrapper = mountView(state)
    const sidebar = wrapper.getComponent(SidebarStub)

    expect(wrapper.text()).toContain('公開筆記')
    expect(wrapper.text()).toContain('作者：威廉')
    expect(wrapper.text()).toContain('#公開')
    expect(wrapper.get('[data-test="public-preview"]').text()).toContain('公開內容')
    expect(sidebar.props('showEditActions')).toBe(false)
  })

  it('隱藏導覽文章的內部標籤，其餘標籤照常顯示', () => {
    const state = createState()
    state.note.value = createPublicNoteRead({ tags: ['guide:DIET_LOG', '飲食'] })
    const wrapper = mountView(state)

    expect(wrapper.text()).toContain('#飲食')
    expect(wrapper.text()).not.toContain('guide:DIET_LOG')
  })

  it('標籤全是導覽內部標籤時不顯示任何標籤', () => {
    const state = createState()
    state.note.value = createPublicNoteRead({ tags: ['guide:OVERVIEW'] })
    const wrapper = mountView(state)

    expect(wrapper.text()).not.toContain('guide:')
    expect(wrapper.text()).not.toContain('#OVERVIEW')
  })

  it('頁首與 sidebar 返回、TOC jump 均委派 page flow', async () => {
    const state = createState()
    const wrapper = mountView(state)

    await wrapper
      .findAll('button')
      .find((button) => button.text().includes('返回公開文章'))!
      .trigger('click')
    await wrapper.get('[data-test="public-back"]').trigger('click')
    await wrapper.get('[data-test="public-jump"]').trigger('click')

    expect(state.goBack).toHaveBeenCalledTimes(2)
    expect(state.handleTocJump).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
  })

  it('無 note 或 loading 時不顯示文章內容', async () => {
    const state = createState()
    state.note.value = null
    const wrapper = mountView(state)
    expect(wrapper.find('[data-test="public-preview"]').exists()).toBe(false)

    state.note.value = createPublicNoteRead()
    state.isLoading.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-test="public-preview"]').exists()).toBe(false)
  })
})
