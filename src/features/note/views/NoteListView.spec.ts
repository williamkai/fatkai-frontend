import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseNoteListReturn } from '../composables/useNoteList'
import { createNoteListRead } from '../test/fixtures'
import NoteListView from './NoteListView.vue'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  useNoteList: vi.fn(),
}))

vi.mock('../composables/useNoteList', () => ({
  useNoteList: mocks.useNoteList,
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mocks.push,
  }),
}))

const EmptyStateStub = defineComponent({
  emits: ['action'],
  setup(_, { emit }) {
    return () =>
      h(
        'button',
        {
          'data-test': 'empty-action',
          onClick: () => emit('action'),
        },
        'empty',
      )
  },
})

const NoteCardStub = defineComponent({
  name: 'NoteCard',
  props: {
    note: { type: Object, required: true },
  },
  emits: ['click', 'delete'],
  setup(props, { emit }) {
    return () =>
      h('div', [
        h(
          'button',
          {
            'data-test': 'open-note',
            onClick: () => emit('click'),
          },
          'open',
        ),
        h(
          'button',
          {
            'data-test': 'delete-note',
            onClick: () => emit('delete', props.note),
          },
          'delete',
        ),
      ])
  },
})

const PaginationStub = defineComponent({
  emits: ['change'],
  setup(_, { emit }) {
    return () =>
      h(
        'button',
        {
          'data-test': 'change-page',
          onClick: () => emit('change', 2),
        },
        'page',
      )
  },
})

const ToolbarStub = defineComponent({
  emits: ['search', 'update:keyword'],
  setup(_, { emit, slots }) {
    return () =>
      h('div', [
        h(
          'button',
          {
            'data-test': 'search',
            onClick: () => emit('search'),
          },
          'search',
        ),
        slots['search-append']?.(),
      ])
  },
})

function createState(): UseNoteListReturn {
  return {
    changePage: vi.fn(),
    fetchNotes: vi.fn(async (): Promise<void> => undefined),
    handleDelete: vi.fn(),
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

function mountView(state: UseNoteListReturn): VueWrapper {
  mocks.useNoteList.mockReturnValue(state)
  return mount(NoteListView, {
    global: {
      stubs: {
        BaseEmptyState: EmptyStateStub,
        BaseListToolbar: ToolbarStub,
        BaseLoading: true,
        BasePageHeader: true,
        BasePagination: PaginationStub,
        ElIcon: true,
        IEpPlus: true,
        NoteCard: NoteCardStub,
      },
    },
  })
}

describe('NoteListView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('啟用 auto fetch，空狀態與具名稱 FAB 都導向新增頁', async () => {
    const state = createState()
    const wrapper = mountView(state)

    expect(mocks.useNoteList).toHaveBeenCalledWith({ fetchListOnMount: true })
    await wrapper.get('[data-test="empty-action"]').trigger('click')
    await wrapper.get('button[aria-label="新增筆記"]').trigger('click')

    expect(mocks.push).toHaveBeenCalledTimes(2)
    expect(mocks.push).toHaveBeenCalledWith({ name: 'NoteCreate' })
  })

  it('卡片開啟 detail、刪除委派 composable，搜尋與分頁委派對應 action', async () => {
    const note = createNoteListRead({ id: 9 })
    const state = createState()
    state.notes.value = [note]
    state.total.value = 13
    const wrapper = mountView(state)

    await wrapper.get('[data-test="open-note"]').trigger('click')
    await wrapper.get('[data-test="delete-note"]').trigger('click')
    await wrapper.get('[data-test="search"]').trigger('click')
    await wrapper.get('[data-test="change-page"]').trigger('click')

    expect(mocks.push).toHaveBeenCalledWith({
      name: 'NoteDetail',
      params: { id: 9 },
    })
    expect(state.handleDelete).toHaveBeenCalledWith(note)
    expect(state.handleSearch).toHaveBeenCalledTimes(1)
    expect(state.fetchNotes).toHaveBeenCalledTimes(1)
  })

  it('標籤輸入框按 Enter 委派 handleTagFilter（L-CS-17）', async () => {
    const state = createState()
    const wrapper = mountView(state)

    const tagInput = wrapper.get('input[aria-label="標籤篩選"]')
    await tagInput.setValue('讀書筆記')
    await tagInput.trigger('keyup.enter')

    expect(state.handleTagFilter).toHaveBeenCalledWith('讀書筆記')
  })
})
