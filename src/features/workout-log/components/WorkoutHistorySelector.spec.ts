import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BaseSelectorDrawer from '@/components/Base/BaseSelectorDrawer.vue'
import { createWorkoutLog } from '../test/fixtures'
import WorkoutHistorySelector from './WorkoutHistorySelector.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  createState: vi.fn(),
}))

vi.mock('../composables/useWorkoutHistorySelector', () => ({
  useWorkoutHistorySelector: () => mocks.createState(),
}))

const DrawerStub = defineComponent({
  name: 'ElDrawer',
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const CardStub = defineComponent({
  name: 'WorkoutLogCard',
  props: { log: { type: Object, required: true }, showDelete: { type: Boolean, default: true } },
  emits: { click: (): boolean => true },
  setup(props, { emit }) {
    return () =>
      h(
        'button',
        {
          'data-log-id': (props.log as { id: number }).id,
          'data-show-delete': props.showDelete,
          onClick: () => emit('click'),
        },
        'select',
      )
  },
})

const PaginationStub = defineComponent({
  emits: { currentChange: (page: number): boolean => page > 0 },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'page', onClick: () => emit('currentChange', 2) })
  },
})

function mountSelector(): ReturnType<typeof mount> {
  return mount(WorkoutHistorySelector, {
    props: { visible: true },
    global: {
      components: { BaseSelectorDrawer },
      stubs: {
        ElDrawer: DrawerStub,
        ElIcon: true,
        ElPagination: PaginationStub,
        WorkoutLogCard: CardStub,
        'i-ep-close': true,
        'i-ep-copy-document': true,
        'i-ep-search': true,
      },
    },
  })
}

describe('WorkoutHistorySelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createState.mockReturnValue({
      changePage: mocks.changePage,
      historyLogs: ref([createWorkoutLog()]),
      isLoading: ref(false),
      queryParams: reactive({ keyword: '', page: 1, per_page: 10 }),
      totalItems: ref(11),
    })
  })

  it('搜尋欄、分頁與關閉控制皆可操作', async () => {
    const wrapper = mountSelector()
    await wrapper.get('input[aria-label="搜尋歷史訓練"]').setValue('腿')
    await wrapper.get('[data-test="page"]').trigger('click')
    await wrapper.get('button[aria-label="關閉歷史訓練選擇"]').trigger('click')

    expect(mocks.createState().queryParams.keyword).toBe('腿')
    expect(mocks.changePage).toHaveBeenCalledWith(2)
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
  })

  it('選取歷史紀錄後回傳完整 log 並關閉', async () => {
    const log = createWorkoutLog()
    const state = {
      changePage: mocks.changePage,
      historyLogs: ref([log]),
      isLoading: ref(false),
      queryParams: reactive({ keyword: '', page: 1, per_page: 10 }),
      totalItems: ref(1),
    }
    mocks.createState.mockReturnValue(state)
    const wrapper = mountSelector()

    expect(wrapper.get('[data-log-id="100"]').attributes('data-show-delete')).toBe('false')
    await wrapper.get('[data-log-id="100"]').trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual([log])
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
  })

  it('loading 與空結果互斥', () => {
    mocks.createState.mockReturnValue({
      changePage: mocks.changePage,
      historyLogs: ref([]),
      isLoading: ref(true),
      queryParams: reactive({ keyword: '', page: 1, per_page: 10 }),
      totalItems: ref(0),
    })
    const loading = mountSelector()
    expect(loading.text()).toContain('讀取歷史紀錄中...')
    expect(loading.text()).not.toContain('找不到紀錄')

    mocks.createState.mockReturnValue({
      changePage: mocks.changePage,
      historyLogs: ref([]),
      isLoading: ref(false),
      queryParams: reactive({ keyword: '', page: 1, per_page: 10 }),
      totalItems: ref(0),
    })
    expect(mountSelector().text()).toContain('找不到紀錄')
  })
})
