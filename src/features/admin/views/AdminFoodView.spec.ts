import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  BasePaginationStub,
  createTableColumnStub,
  ElButtonStub,
  SlotStub,
} from '../test/componentStubs'
import { createAdminFood } from '../test/fixtures'
import AdminFoodView from './AdminFoodView.vue'

const mocks = vi.hoisted(() => ({
  changePage: vi.fn(),
  createState: vi.fn(),
  handleSearch: vi.fn(),
  syncImages: vi.fn(),
  uploadImage: vi.fn(),
}))

vi.mock('../composables/useAdminFood', () => ({
  useAdminFood: () => mocks.createState(),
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
          onClick: () => emit('update:keyword', '雞'),
        }),
      ])
  },
})

function setState(hasData = true): ReturnType<typeof createAdminFood> {
  const food = createAdminFood({ image_url: '/food.png' })
  mocks.createState.mockReturnValue({
    changePage: mocks.changePage,
    foodList: ref(hasData ? [food] : []),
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
  return food
}

function mountView(food: ReturnType<typeof createAdminFood>): ReturnType<typeof mount> {
  return mount(AdminFoodView, {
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
        ElTableColumn: createTableColumnStub(food),
        ElTag: SlotStub,
        ElTooltip: SlotStub,
      },
    },
  })
}

describe('AdminFoodView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.uploadImage.mockResolvedValue(true)
    mocks.syncImages.mockResolvedValue(undefined)
  })

  it('渲染公開食物，轉送搜尋、圖片同步與分頁', async () => {
    const food = setState()
    const wrapper = mountView(food)

    expect(wrapper.text()).toContain('共 1 筆食物資料')
    expect(wrapper.text()).toContain('雞胸肉')
    expect(wrapper.find('[alt="雞胸肉 的代表圖片"]').exists()).toBe(true)
    await wrapper.get('[data-test="search"]').trigger('click')
    await wrapper.get('button[aria-label="同步食物 雞胸肉 的圖片至空白 Fork"]').trigger('click')
    await wrapper.get('[data-test="pagination"]').trigger('click')

    expect(mocks.handleSearch).toHaveBeenCalledTimes(1)
    expect(mocks.syncImages).toHaveBeenCalledWith(5)
    expect(mocks.changePage).toHaveBeenCalledWith(2)
  })

  it('選擇檔案後以上一個 upload target 上傳並清空 input', async () => {
    const food = setState()
    const wrapper = mountView(food)
    const input = wrapper.get<HTMLInputElement>('input[type="file"]')
    const file = new File(['image'], 'food.png', { type: 'image/png' })
    const clickSpy = vi.spyOn(input.element, 'click')

    await wrapper.get('button[aria-label="上傳食物 雞胸肉 的代表圖片"]').trigger('click')
    expect(clickSpy).toHaveBeenCalledTimes(1)
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    await input.trigger('change')

    expect(mocks.uploadImage).toHaveBeenCalledWith(5, file)
    expect(input.element.value).toBe('')
  })

  it('無資料時顯示 empty state 且不顯示分頁', () => {
    const food = setState(false)
    const wrapper = mountView(food)

    expect(wrapper.find('base-empty-state-stub').exists()).toBe(true)
    expect(wrapper.find('[data-test="pagination"]').exists()).toBe(false)
  })
})
