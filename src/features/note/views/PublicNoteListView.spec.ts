import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UsePublicNoteListReturn } from '../composables/usePublicNoteList'
import { PUBLIC_ARTICLE_TAGS } from '../constants/publicArticleTags'
import { createPublicNoteListRead } from '../test/fixtures'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import PublicNoteListView from './PublicNoteListView.vue'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  usePublicNoteList: vi.fn(),
}))

vi.mock('../composables/usePublicNoteList', () => ({
  usePublicNoteList: mocks.usePublicNoteList,
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mocks.push,
    replace: mocks.replace,
  }),
  useRoute: () => ({ query: {} }),
}))

const NoteCardStub = defineComponent({
  name: 'NoteCard',
  props: {
    note: { type: Object, required: true },
    to: { type: Object, required: true },
    showDelete: { type: Boolean, default: true },
  },
  setup() {
    return () => h('div', 'note-card')
  },
})

const ListToolbarStub = defineComponent({
  name: 'BaseListToolbar',
  setup(_, { slots }) {
    return () =>
      h('div', [slots.default?.(), slots['search-append']?.(), slots.actions?.(), slots.bottom?.()])
  },
})

const PaginationStub = defineComponent({
  props: {
    total: { type: Number, required: true },
  },
  emits: ['change', 'update:currentPage'],
  setup(props, { emit }) {
    // 對齊 BasePagination 實際行為：total <= 0 時不渲染分頁
    return () =>
      props.total > 0
        ? h(
            'button',
            {
              'data-test': 'public-page',
              onClick: () => emit('change', 2),
            },
            'page',
          )
        : null
  },
})

function createState(): UsePublicNoteListReturn {
  return {
    changePage: vi.fn(),
    fetchNotes: vi.fn(async (): Promise<void> => undefined),
    handleSearch: vi.fn(),
    handleTagFilter: vi.fn(),
    isLoading: ref(false),
    loadError: ref(false),
    notes: ref([]),
    queryParams: {
      keyword: '',
      page: 1,
      per_page: 12,
    },
    total: ref(0),
  }
}

function mountView(state: UsePublicNoteListReturn): VueWrapper {
  mocks.usePublicNoteList.mockReturnValue(state)
  return mount(PublicNoteListView, {
    global: {
      stubs: {
        BaseEmptyState: defineComponent({
          template: '<div data-test="empty-public">empty</div>',
        }),
        BaseListToolbar: ListToolbarStub,
        BaseLoadError,
        BaseLoading: true,
        BasePageHeader: true,
        BasePagination: PaginationStub,
        NoteCard: NoteCardStub,
      },
    },
  })
}

describe('PublicNoteListView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('無資料時顯示公開空狀態且不顯示分頁', () => {
    const wrapper = mountView(createState())

    expect(wrapper.find('[data-test="empty-public"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="public-page"]').exists()).toBe(false)
  })

  it('載入失敗時顯示載入失敗區塊而非空狀態，重新載入會呼叫 fetchNotes', async () => {
    const state = createState()
    state.loadError.value = true
    const wrapper = mountView(state)

    expect(wrapper.find('[data-test="empty-public"]').exists()).toBe(false)
    await wrapper.getComponent(BaseLoadError).get('button').trigger('click')

    expect(state.fetchNotes).toHaveBeenCalledOnce()
  })

  it('公開卡片禁止刪除、連到 public detail 路由，有資料時顯示分頁', async () => {
    const note = createPublicNoteListRead({ id: 12 })
    const state = createState()
    state.notes.value = [note]
    state.total.value = 13
    const wrapper = mountView(state)
    const card = wrapper.getComponent(NoteCardStub)

    expect(card.props('showDelete')).toBe(false)
    expect(card.props('to')).toEqual({ name: 'PublicNoteDetail', params: { id: 12 } })

    await wrapper.get('[data-test="public-page"]').trigger('click')

    expect(state.changePage).toHaveBeenCalledWith(2)
  })

  it('點擊標籤快篩按鈕會呼叫 handleTagFilter 並把標籤寫入網址查詢字串', async () => {
    const firstTag = PUBLIC_ARTICLE_TAGS[0]!
    const state = createState()
    const wrapper = mountView(state)

    const chip = wrapper.findAll('button').find((btn) => btn.text() === firstTag.label)
    await chip!.trigger('click')

    expect(state.handleTagFilter).toHaveBeenCalledWith(firstTag.tag)
    expect(mocks.replace).toHaveBeenCalledWith({
      name: 'PublicNoteList',
      query: { tag: firstTag.tag },
    })
  })

  it('點擊「全部」會清除標籤篩選並移除網址查詢字串', async () => {
    const state = createState()
    state.queryParams.tag = '導覽'
    const wrapper = mountView(state)

    const chip = wrapper.findAll('button').find((btn) => btn.text() === '全部')
    await chip!.trigger('click')

    expect(state.handleTagFilter).toHaveBeenCalledWith('')
    expect(mocks.replace).toHaveBeenCalledWith({ name: 'PublicNoteList' })
  })

  it('重複點擊已選取的標籤不會重送請求（避免浪費公開讀取的共用限流額度）', async () => {
    const firstTag = PUBLIC_ARTICLE_TAGS[0]!
    const state = createState()
    state.queryParams.tag = firstTag.tag
    const wrapper = mountView(state)

    const chip = wrapper.findAll('button').find((btn) => btn.text() === firstTag.label)
    await chip!.trigger('click')

    expect(state.handleTagFilter).not.toHaveBeenCalled()
    expect(mocks.replace).not.toHaveBeenCalled()
  })
})
