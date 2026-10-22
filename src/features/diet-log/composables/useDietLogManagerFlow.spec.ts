import { flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateFoodData, FoodItem } from '@/features/food-library/types'
import type { BasketItem } from '../types'
import { useDietLogManagerFlow, type UseDietLogManagerFlowReturn } from './useDietLogManagerFlow'

const mocks = vi.hoisted(() => ({
  addToBasket: vi.fn(),
  changePage: vi.fn(),
  clearBasket: vi.fn(),
  clearList: vi.fn(),
  ensureLoaded: vi.fn(),
  fetchFoods: vi.fn(),
  flush: vi.fn(),
  handleSearch: vi.fn(),
  openCreate: vi.fn(),
  removeFromBasket: vi.fn(),
  schedule: vi.fn(),
  submitForm: vi.fn(),
  updateBasketServing: vi.fn(),
  useDebouncedCallback: vi.fn(),
  useDietBasket: vi.fn(),
  useFoodLibraryPage: vi.fn(),
  useUserPreferences: vi.fn(),
}))

// 本機優先／線上分流、scope、排序、分頁、新增都屬於 useFoodLibraryPage（與食物庫頁共用，
// 由 useFoodLibraryPage.spec.ts／useCatalogLibraryPage.spec.ts 覆蓋）；這裡只驗證抽屜與購物車流程
vi.mock('@/features/food-library/composables/useFoodLibraryPage', () => ({
  useFoodLibraryPage: mocks.useFoodLibraryPage,
}))

vi.mock('@/features/user/composables/useUserPreferences', () => ({
  useUserPreferences: mocks.useUserPreferences,
}))

vi.mock('@/composables/useDebouncedCallback', () => ({
  useDebouncedCallback: mocks.useDebouncedCallback,
}))

vi.mock('./useDietBasket', () => ({
  useDietBasket: mocks.useDietBasket,
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function createFood(overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    id: 1,
    client_uuid: 'food-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    display_title: '雞胸肉',
    name: '雞胸肉',
    brand: null,
    vendors: [],
    category_id: null,
    category_name: null,
    manufacturer: null,
    source_label: null,
    caffeine: null,
    allergens: null,
    description: null,
    image_url: null,
    serving_amount: 100,
    serving_unit: 'g',
    total_servings: 1,
    calories: 120,
    protein: 20,
    fat: 2,
    carbohydrates: 3,
    saturated_fat: null,
    trans_fat: null,
    sugar: null,
    fiber: null,
    sodium: null,
    is_public: true,
    creator_id: null,
    parent_id: null,
    ...overrides,
  }
}

function createBasketItem(overrides: Partial<BasketItem> = {}): BasketItem {
  return {
    food_item_id: 1,
    name: '雞胸肉',
    brand: null,
    calories: 120,
    protein: 20,
    fat: 2,
    carbohydrates: 3,
    unit: 'g',
    serving_count: 1.5,
    record_at: '2026-07-25T04:00:00Z',
    ...overrides,
  }
}

interface MountedManager {
  state: UseDietLogManagerFlowReturn
  basket: ReturnType<typeof ref<BasketItem[]>>
  foodList: ReturnType<typeof ref<FoodItem[]>>
  unmount: () => void
}

function mountManager(
  createBatchLog: (data: {
    items: Array<{
      food_item_id: number
      serving_count: number
      meal_type?: 'breakfast' | 'lunch' | 'dinner' | 'snack'
      record_at?: string
    }>
  }) => Promise<boolean>,
  onSuccess: () => void | Promise<void> = vi.fn(),
): MountedManager {
  const basket = ref<BasketItem[]>([])
  const foodList = ref<FoodItem[]>([])
  mocks.clearBasket.mockImplementation(() => {
    basket.value = []
  })
  mocks.useDietBasket.mockReturnValue({
    addToBasket: mocks.addToBasket,
    basket,
    basketTotalCalories: computed(() => 180),
    clearBasket: mocks.clearBasket,
    isBasketFull: computed(() => false),
    removeFromBasket: mocks.removeFromBasket,
    updateBasketServing: mocks.updateBasketServing,
  })
  mocks.clearList.mockImplementation(() => {
    foodList.value = []
  })
  mocks.useFoodLibraryPage.mockReturnValue({
    canAttachImageOnCreate: computed(() => true),
    changePage: mocks.changePage,
    clearList: mocks.clearList,
    fetchFoods: mocks.fetchFoods,
    foodList,
    handleSearch: mocks.handleSearch,
    isFormSubmitting: computed(() => false),
    isLoading: computed(() => false),
    openCreate: mocks.openCreate,
    queryParams: reactive({
      keyword: '',
      page: 1,
      per_page: 12,
      scope: 'smart',
    }),
    showFormDialog: ref(false),
    submitForm: mocks.submitForm,
    totalItems: computed(() => 0),
  })
  mocks.useUserPreferences.mockReturnValue({
    dietSearchKeywords: computed(() => ['雞胸', '地瓜']),
    ensureLoaded: mocks.ensureLoaded,
  })
  mocks.useDebouncedCallback.mockReturnValue({
    cancel: vi.fn(),
    flush: mocks.flush,
    schedule: mocks.schedule,
  })

  let captured: UseDietLogManagerFlowReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useDietLogManagerFlow({
          createBatchLog,
          recordDate: ref('2026-07-25'),
          dashboard: ref(null),
          onSuccess,
        })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Diet Log Manager flow was not created')
  return {
    state: captured,
    basket,
    foodList,
    unmount: () => wrapper.unmount(),
  }
}

describe('useDietLogManagerFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    mocks.ensureLoaded.mockResolvedValue(undefined)
    mocks.fetchFoods.mockResolvedValue(undefined)
    mocks.handleSearch.mockResolvedValue(undefined)
    mocks.submitForm.mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('開啟時重設 Basket／查詢並載入偏好與食物；關閉後延遲清單', async () => {
    const manager = mountManager(vi.fn().mockResolvedValue(true))
    manager.foodList.value = [createFood()]

    manager.state.openAddDialog('dinner')
    await flushPromises()

    expect(manager.state.activeMealType.value).toBe('dinner')
    expect(manager.state.queryParams).toMatchObject({
      keyword: '',
      scope: 'smart',
    })
    expect(mocks.clearBasket).toHaveBeenCalledTimes(1)
    expect(mocks.ensureLoaded).toHaveBeenCalledTimes(1)
    expect(mocks.fetchFoods).toHaveBeenCalledTimes(1)

    manager.state.closeDrawer()
    await flushPromises()
    vi.advanceTimersByTime(299)
    expect(manager.foodList.value).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(manager.foodList.value).toEqual([])
    manager.unmount()
  })

  it('卸載時取消關閉 Drawer 的延遲清單重設', async () => {
    const manager = mountManager(vi.fn().mockResolvedValue(true))
    manager.foodList.value = [createFood()]
    manager.state.openAddDialog('lunch')
    await flushPromises()
    manager.state.closeDrawer()
    await flushPromises()

    manager.unmount()
    vi.advanceTimersByTime(300)

    expect(manager.foodList.value).toHaveLength(1)
  })

  it('關鍵字輸入採 debounce，清空與 chip 選擇立即搜尋', () => {
    const manager = mountManager(vi.fn().mockResolvedValue(true))

    manager.state.onKeywordInput('雞')
    expect(manager.state.queryParams.keyword).toBe('雞')
    expect(mocks.schedule).toHaveBeenCalledTimes(1)

    manager.state.handleClearKeyword()
    expect(manager.state.queryParams.keyword).toBe('')
    expect(mocks.flush).toHaveBeenCalledTimes(1)

    manager.state.handleKeywordChipSelect('地瓜')
    manager.state.handleKeywordChipSelect('地瓜')
    expect(manager.state.queryParams.keyword).toBe('地瓜')
    expect(mocks.flush).toHaveBeenCalledTimes(2)
    manager.unmount()
  })

  it('批次送出期間忽略重複操作，成功後刷新、關閉並清空', async () => {
    const deferred = createDeferred<boolean>()
    const createBatchLog = vi.fn(() => deferred.promise)
    const onSuccess = vi.fn().mockResolvedValue(undefined)
    const manager = mountManager(createBatchLog, onSuccess)
    manager.basket.value = [createBasketItem()]
    manager.state.openAddDialog('lunch')
    await flushPromises()
    manager.basket.value = [createBasketItem()]
    mocks.clearBasket.mockClear()

    const first = manager.state.handleBatchSave()
    const second = manager.state.handleBatchSave()

    expect(manager.state.isSubmitting.value).toBe(true)
    expect(createBatchLog).toHaveBeenCalledTimes(1)
    deferred.resolve(true)
    await Promise.all([first, second])

    expect(createBatchLog).toHaveBeenCalledWith({
      items: [
        {
          food_item_id: 1,
          serving_count: 1.5,
          meal_type: 'lunch',
          record_at: '2026-07-25T04:00:00Z',
        },
      ],
    })
    expect(onSuccess).toHaveBeenCalledTimes(1)
    expect(manager.state.isManagerVisible.value).toBe(false)
    expect(mocks.clearBasket).toHaveBeenCalledTimes(1)
    expect(manager.state.isSubmitting.value).toBe(false)
    manager.unmount()
  })

  it('M-005：送出期間新加入籃子的項目，成功後只移除已送出的，不被一併清掉', async () => {
    const deferred = createDeferred<boolean>()
    const createBatchLog = vi.fn(() => deferred.promise)
    const manager = mountManager(createBatchLog, vi.fn().mockResolvedValue(undefined))
    manager.state.openAddDialog('lunch')
    await flushPromises()
    const submitted = createBasketItem()
    manager.basket.value = [submitted]
    mocks.clearBasket.mockClear()
    mocks.removeFromBasket.mockClear()
    mocks.removeFromBasket.mockImplementation((index: number) => {
      manager.basket.value = (manager.basket.value ?? []).filter((_, i) => i !== index)
    })

    const saving = manager.state.handleBatchSave()
    const lateItem = createBasketItem({ food_item_id: 2 })
    manager.basket.value = [...manager.basket.value, lateItem]
    deferred.resolve(true)
    await saving

    expect(mocks.clearBasket).not.toHaveBeenCalled()
    expect(manager.basket.value).toEqual([lateItem])
    manager.unmount()
  })

  it('批次失敗時保留 Drawer 與 Basket 供重試', async () => {
    const createBatchLog = vi.fn().mockResolvedValue(false)
    const onSuccess = vi.fn()
    const manager = mountManager(createBatchLog, onSuccess)
    manager.state.openAddDialog('breakfast')
    await flushPromises()
    manager.basket.value = [createBasketItem()]
    mocks.clearBasket.mockClear()

    await manager.state.handleBatchSave()

    expect(onSuccess).not.toHaveBeenCalled()
    expect(manager.state.isManagerVisible.value).toBe(true)
    expect(manager.basket.value).toHaveLength(1)
    expect(mocks.clearBasket).not.toHaveBeenCalled()
    expect(manager.state.isSubmitting.value).toBe(false)
    manager.unmount()
  })

  it('新增食物與 Basket 點擊只委派既有 composable 並展開 Basket', async () => {
    const manager = mountManager(vi.fn().mockResolvedValue(true))
    const food = createFood()
    const payload: CreateFoodData = {
      name: '地瓜',
      calories: 100,
      protein: 2,
      fat: 0,
      carbohydrates: 24,
    }
    manager.state.isBasketExpanded.value = false

    manager.state.handleAddToBasket(food)
    manager.state.openCreateDialog()
    await manager.state.submitFoodForm(payload)

    expect(mocks.addToBasket).toHaveBeenCalledWith(food, '2026-07-25')
    expect(manager.state.isBasketExpanded.value).toBe(true)
    expect(mocks.openCreate).toHaveBeenCalledTimes(1)
    expect(mocks.submitForm).toHaveBeenCalledWith(payload, undefined)
    manager.unmount()
  })

  it('以 autoFetch: false 建立食物庫頁狀態，掛載時不打 API', () => {
    const manager = mountManager(vi.fn().mockResolvedValue(true))

    expect(mocks.useFoodLibraryPage).toHaveBeenCalledWith({ autoFetch: false })
    expect(mocks.fetchFoods).not.toHaveBeenCalled()
    manager.unmount()
  })

  it('自訂新增的圖片原樣交給 submitForm，由食物庫頁處理綁圖與本機草稿分流', async () => {
    const manager = mountManager(vi.fn().mockResolvedValue(true))
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    const payload = { name: '地瓜', calories: 100 } as CreateFoodData

    expect(manager.state.canAttachFoodImage.value).toBe(true)
    await manager.state.submitFoodForm(payload, file)

    expect(mocks.submitForm).toHaveBeenCalledWith(payload, file)
    manager.unmount()
  })
})
