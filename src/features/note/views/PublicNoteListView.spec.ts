import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UsePublicNoteListReturn } from '../composables/usePublicNoteList'
import { createPublicNoteListRead } from '../test/fixtures'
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
    showDelete: { type: Boolean, default: true },
  },
  emits: ['click'],
  setup(_, { emit }) {
    return () =>
      h(
        'button',
        {
          'data-test': 'open-public-note',
          onClick: () => emit('click'),
        },
        'open',
      )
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
        BaseListToolbar: true,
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

  it('公開卡片禁止刪除、點擊導向 public detail，有資料時顯示分頁', async () => {
    const note = createPublicNoteListRead({ id: 12 })
    const state = createState()
    state.notes.value = [note]
    state.total.value = 13
    const wrapper = mountView(state)
    const card = wrapper.getComponent(NoteCardStub)

    expect(card.props('showDelete')).toBe(false)
    await wrapper.get('[data-test="open-public-note"]').trigger('click')
    await wrapper.get('[data-test="public-page"]').trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({
      name: 'PublicNoteDetail',
      params: { id: 12 },
    })
    expect(state.changePage).toHaveBeenCalledWith(2)
  })
})
