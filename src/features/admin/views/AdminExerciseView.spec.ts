import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BasePaginationStub,
  createTableColumnStub,
  ElButtonStub,
  SlotStub,
} from '../test/componentStubs'
import { createAdminExercise } from '../test/fixtures'
import AdminExerciseView from './AdminExerciseView.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  createState: vi.fn(),
  handleSearch: vi.fn(),
  syncImages: vi.fn(),
  uploadImage: vi.fn(),
}))

vi.mock('../composables/useAdminExercise', () => ({
  useAdminExercise: () => mocks.createState(),
}))

const CatalogToolbarStub = defineComponent({
  name: 'AdminCatalogListToolbar',
  emits: {
    search: (): boolean => true,
    'update:keyword': (value: string): boolean => value.length > 0,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'search', onClick: () => emit('search') }),
        h('button', {
          'data-test': 'keyword',
          onClick: () => emit('update:keyword', '臥推'),
        }),
      ])
  },
})

function setState(hasData = true): ReturnType<typeof createAdminExercise> {
  const exercise = createAdminExercise({ image_url: '/bench.png' })
  mocks.createState.mockReturnValue({
    changePage: mocks.changePage,
    exerciseList: ref(hasData ? [exercise] : []),
    handleSearch: mocks.handleSearch,
    isLoading: ref(false),
    isSyncing: ref(false),
    isUploading: ref(false),
    queryParams: reactive({
      creator_id: null,
      is_public: null,
      keyword: '',
      order: 'desc',
      page: 1,
      per_page: 10,
      sort_by: 'updated_at',
    }),
    syncImages: mocks.syncImages,
    totalItems: ref(hasData ? 1 : 0),
    uploadImage: mocks.uploadImage,
  })
  return exercise
}

function mountView(exercise: ReturnType<typeof createAdminExercise>): ReturnType<typeof mount> {
  return mount(AdminExerciseView, {
    global: {
      stubs: {
        AdminCatalogListToolbar: CatalogToolbarStub,
        BaseEmptyState: true,
        BaseLoading: true,
        BasePageHeader: true,
        BasePagination: BasePaginationStub,
        ElButton: ElButtonStub,
        ElImage: true,
        ElTable: SlotStub,
        ElTableColumn: createTableColumnStub(exercise),
        ElTag: SlotStub,
        ElTooltip: SlotStub,
      },
    },
  })
}

describe('AdminExerciseView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.uploadImage.mockResolvedValue(true)
    mocks.syncImages.mockResolvedValue(undefined)
  })

  it('渲染公開動作並轉送搜尋、同步與分頁', async () => {
    const exercise = setState()
    const wrapper = mountView(exercise)

    expect(wrapper.text()).toContain('共 1 筆動作資料')
    expect(wrapper.text()).toContain('平板槓鈴臥推')
    expect(wrapper.find('[alt="平板槓鈴臥推 的代表圖片"]').exists()).toBe(true)
    await wrapper.get('[data-test="search"]').trigger('click')
    await wrapper
      .get('button[aria-label="同步動作 平板槓鈴臥推 的圖片至空白 Fork"]')
      .trigger('click')
    await wrapper.get('[data-test="pagination"]').trigger('click')

    expect(mocks.handleSearch).toHaveBeenCalledTimes(1)
    expect(mocks.syncImages).toHaveBeenCalledWith(3)
    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })

  it('選擇圖片後呼叫目標動作上傳並重設 input', async () => {
    const exercise = setState()
    const wrapper = mountView(exercise)
    const input = wrapper.get<HTMLInputElement>('input[type="file"]')
    const file = new File(['image'], 'bench.png', { type: 'image/png' })
    const clickSpy = vi.spyOn(input.element, 'click')

    await wrapper.get('button[aria-label="上傳動作 平板槓鈴臥推 的代表圖片"]').trigger('click')
    expect(clickSpy).toHaveBeenCalledTimes(1)
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    await input.trigger('change')

    expect(mocks.uploadImage).toHaveBeenCalledWith(3, file)
    expect(input.element.value).toBe('')
  })

  it('私人動作不提供圖片操作', () => {
    const exercise = setState()
    exercise.is_public = false
    const wrapper = mountView(exercise)

    expect(wrapper.text()).toContain('無操作')
    expect(wrapper.find('button[aria-label^="上傳動作"]').exists()).toBe(false)
  })
})
