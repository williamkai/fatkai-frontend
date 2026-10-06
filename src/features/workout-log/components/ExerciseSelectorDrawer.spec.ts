import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseQueryParams } from '@/features/exercise-library/types'
import { createExerciseItem } from '../test/fixtures'
import ExerciseSelectorDrawer from './ExerciseSelectorDrawer.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  createState: vi.fn(),
  handleChipClick: vi.fn(),
  onKeywordInput: vi.fn(),
  openCreate: vi.fn(),
  submitForm: vi.fn(),
  triggerSearch: vi.fn(),
}))

vi.mock('../composables/useExerciseSelector', () => ({
  useExerciseSelector: () => mocks.createState(),
}))

const DrawerStub = defineComponent({
  setup(_, { slots }) {
    return () => h('section', slots.default?.())
  },
})

const ToolbarStub = defineComponent({
  name: 'BaseListToolbar',
  emits: {
    search: (): boolean => true,
    'update:keyword': (value: string): boolean => typeof value === 'string',
  },
  setup(_, { emit, slots }) {
    return () =>
      h('div', [
        h('button', {
          'data-test': 'keyword',
          onClick: () => emit('update:keyword', '臥推'),
        }),
        h('button', { 'data-test': 'search', onClick: () => emit('search') }),
        slots['search-append']?.(),
        slots.actions?.(),
      ])
  },
})

const ListItemStub = defineComponent({
  name: 'BaseListItem',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h('div', { ...attrs }, [slots.prefix?.(), slots.default?.(), slots.suffix?.()])
  },
})

const PaginationStub = defineComponent({
  emits: { currentChange: (page: number): boolean => page > 0 },
  setup(_, { emit }) {
    return () => h('button', { 'data-test': 'page', onClick: () => emit('currentChange', 2) })
  },
})

const FormDialogStub = defineComponent({
  name: 'ExerciseFormDialog',
  emits: { submit: (payload: object): boolean => Boolean(payload) },
  setup(_, { emit }) {
    return () =>
      h('button', {
        'data-test': 'submit-form',
        onClick: () => emit('submit', { name: '硬舉', part: '背' }),
      })
  },
})

function createState(
  options: { empty?: boolean; loading?: boolean } = {},
): Record<string, unknown> {
  return {
    changePage: mocks.changePage,
    exerciseList: ref(options.empty ? [] : [createExerciseItem()]),
    handleChipClick: mocks.handleChipClick,
    isFormSubmitting: ref(false),
    isLoading: ref(options.loading ?? false),
    onKeywordInput: mocks.onKeywordInput,
    openCreate: mocks.openCreate,
    queryParams: reactive<ExerciseQueryParams>({
      keyword: '',
      page: 3,
      per_page: 12,
      scope: 'smart',
    }),
    showFormDialog: ref(false),
    submitForm: mocks.submitForm,
    totalItems: ref(options.empty ? 0 : 20),
    triggerSearch: mocks.triggerSearch,
  }
}

function mountDrawer(visible = false, publicOnly = false): ReturnType<typeof mount> {
  return mount(ExerciseSelectorDrawer, {
    props: { visible, publicOnly },
    global: {
      stubs: {
        BaseListItem: ListItemStub,
        BaseListToolbar: ToolbarStub,
        ElDrawer: DrawerStub,
        ElIcon: true,
        ElPagination: PaginationStub,
        ExerciseFormDialog: FormDialogStub,
        'i-ep-close': true,
        'i-ep-plus': true,
      },
    },
  })
}

describe('ExerciseSelectorDrawer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createState.mockReturnValue(createState())
  })

  it('關鍵字輸入、搜尋、部位 chip 與分頁皆委派 composable', async () => {
    const wrapper = mountDrawer(true)

    await wrapper.get('[data-test="keyword"]').trigger('click')
    expect(mocks.onKeywordInput).toHaveBeenCalledWith('臥推')

    await wrapper.get('[data-test="search"]').trigger('click')
    expect(mocks.triggerSearch).toHaveBeenCalledWith(true)

    const leg = wrapper.findAll('button').find((button) => button.text() === '腿')
    await leg?.trigger('click')
    expect(mocks.handleChipClick).toHaveBeenCalledWith('腿')

    await wrapper.get('[data-test="page"]').trigger('click')
    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })

  it('publicOnly 時仍保留自訂新增入口與表單', () => {
    const wrapper = mountDrawer(true, true)
    expect(wrapper.text()).toContain('自定義')
    expect(wrapper.find('[data-test="submit-form"]').exists()).toBe(true)
  })

  it('不顯示切換動作範圍的按鈕：新增到訓練任務一律鎖定智慧範圍', () => {
    const wrapper = mountDrawer(true)
    expect(wrapper.find('button[aria-label^="切換動作範圍"]').exists()).toBe(false)
  })

  it('動作項目支援滑鼠與鍵盤選取，關閉按鈕更新 v-model', async () => {
    const wrapper = mountDrawer(true)
    const item = wrapper.get('[aria-label="加入動作 深蹲"]')

    await item.trigger('keydown.enter')
    await item.trigger('keydown.space')
    expect(wrapper.emitted('select')).toHaveLength(2)
    expect(wrapper.emitted('select')?.[0]?.[0]).toMatchObject({ id: 10 })

    await wrapper.get('button[aria-label="關閉動作選擇"]').trigger('click')
    expect(wrapper.emitted('update:visible')?.[0]).toEqual([false])
  })

  it('動作有自己上傳的圖片時優先顯示，不用部位通用圖示', () => {
    mocks.createState.mockReturnValue({
      ...createState(),
      exerciseList: ref([createExerciseItem({ image_url: '/media/exercise/squat.png' })]),
    })
    const wrapper = mountDrawer(true)

    const img = wrapper.get('[aria-label="加入動作 深蹲"] img')
    expect(img.attributes('src')).toContain('/media/exercise/squat.png')
  })

  it('空結果可開啟建立表單，表單 submit 委派 composable', async () => {
    mocks.createState.mockReturnValue(createState({ empty: true }))
    const wrapper = mountDrawer(true)
    const create = wrapper.findAll('button').find((button) => button.text().includes('建立新動作'))

    await create?.trigger('click')
    await wrapper.get('[data-test="submit-form"]').trigger('click')
    expect(mocks.openCreate).toHaveBeenCalledTimes(1)
    expect(mocks.submitForm).toHaveBeenCalledWith({ name: '硬舉', part: '背' })
  })

  it('loading 狀態不顯示空結果', () => {
    mocks.createState.mockReturnValue(createState({ empty: true, loading: true }))
    const wrapper = mountDrawer(true)
    expect(wrapper.text()).toContain('正在搜尋動作庫...')
    expect(wrapper.text()).not.toContain('找不到相關動作')
  })
})
