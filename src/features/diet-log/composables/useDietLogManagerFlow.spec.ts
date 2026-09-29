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
  useFoodList: vi.fn(),
  useUserPreferences: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  // 這份測試檔專測「已同步」讀寫路徑；本機分支另有獨立 describe 覆蓋。
  shouldUseLocalMirror: { value: false },
  searchOffline: vi.fn(),
  listOffline: vi.fn(),
  createOffline: vi.fn(),
  uploadImage: vi.fn(),
}))

vi.mock('@/features/food-library/composables/useFoodList', () => ({
  useFoodList: mocks.useFoodList,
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

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({
    shouldReadLocalMirror: mocks.shouldUseLocalMirror,
    // 這份測試的新增一律走本機草稿；本機優先模式下的線上優先新增見 useCatalogLocalFirstCreate.spec.ts
    mode: { value: 'local_only_by_choice' },
  }),
}))

vi.mock('@/stores/serverAvailability', () => ({
  useServerAvailabilityStore: () => ({ isServerAvailable: true, markServerUnavailable: vi.fn() }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { id: 1 }, hasModule: () => true }),
}))

vi.mock('@/features/food-library/composables/useFoodImageUpload', () => ({
  useFoodImageUpload: () => ({
    uploadImage: mocks.uploadImage,
    isUploading: { value: false },
    isOnline: { value: true },
  }),
}))

vi.mock('@/features/food-library/composables/useFoodCatalogSync', () => ({
  useFoodCatalogSync: () => ({
    searchOffline: mocks.searchOffline,
    listOffline: mocks.listOffline,
    createOffline: mocks.createOffline,
  }),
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
  mocks.useFoodList.mockReturnValue({
    changePage: mocks.changePage,
    fetchFoods: mocks.fetchFoods,
    foodList,
    handleSearch: mocks.handleSearch,
    isFormSubmitting: ref(false),
    isLoading: ref(false),
    openCreate: mocks.openCreate,
    queryParams: reactive({
      keyword: '',
      page: 1,
      per_page: 12,
      scope: 'smart',
    }),
    showFormDialog: ref(false),
    submitForm: mocks.submitForm,
    totalItems: ref(0),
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
    mocks.shouldUseLocalMirror.value = false
    mocks.ensureLoaded.mockResolvedValue(undefined)
    mocks.fetchFoods.mockResolvedValue(undefined)
    mocks.handleSearch.mockResolvedValue(undefined)
    mocks.submitForm.mockResolvedValue(undefined)
    mocks.searchOffline.mockResolvedValue([])
    mocks.listOffline.mockResolvedValue([])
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
    expect(mocks.submitForm).toHaveBeenCalledWith(payload)
    manager.unmount()
  })

  it('自訂新增時附的圖片會在建立成功後上傳到公開根項目，並重抓清單', async () => {
    mocks.submitForm.mockResolvedValue(createFood({ id: 88, parent_id: 87 }))
    mocks.uploadImage.mockResolvedValue('/v1/files/public/a.png')
    const manager = mountManager(vi.fn().mockResolvedValue(true))
    await flushPromises()
    mocks.fetchFoods.mockClear()
    const file = new File(['x'], 'a.png', { type: 'image/png' })

    expect(manager.state.canAttachFoodImage.value).toBe(true)
    await manager.state.submitFoodForm({ name: '地瓜', calories: 100 } as CreateFoodData, file)

    expect(mocks.uploadImage).toHaveBeenCalledWith(87, file)
    expect(mocks.fetchFoods).toHaveBeenCalledTimes(1)
    manager.unmount()
  })
})

describe('useDietLogManagerFlow（shouldUseLocalMirror = true：本機優先分流）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    mocks.shouldUseLocalMirror.value = true
    mocks.ensureLoaded.mockResolvedValue(undefined)
    mocks.fetchFoods.mockResolvedValue(undefined)
    mocks.handleSearch.mockResolvedValue(undefined)
    mocks.submitForm.mockResolvedValue(undefined)
    mocks.searchOffline.mockResolvedValue([])
    mocks.listOffline.mockResolvedValue([])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('開啟時查本地目錄快取（listOffline），不呼叫線上 fetchFoods', async () => {
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'food-1',
        serverId: 20,
        name: '雞胸肉',
        brand: null,
        description: null,
        servingAmount: 100,
        servingUnit: 'g',
        totalServings: 1,
        calories: 165,
        protein: 31,
        fat: 3.6,
        carbohydrates: 0,
        saturatedFat: null,
        transFat: null,
        sugar: null,
        fiber: null,
        sodium: 74,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
      },
    ])
    const manager = mountManager(vi.fn().mockResolvedValue(true))

    manager.state.openAddDialog('breakfast')
    await flushPromises()

    expect(mocks.listOffline).toHaveBeenCalledTimes(1)
    expect(mocks.fetchFoods).not.toHaveBeenCalled()
    expect(manager.state.foodList.value.map((f) => f.name)).toEqual(['雞胸肉'])
    manager.unmount()
  })

  it('建立自訂食物時改呼叫 createOffline（本機儲存，未同步），不打線上 API', async () => {
    mocks.createOffline.mockResolvedValue({
      clientUuid: 'food-new',
      serverId: null,
      name: '地瓜',
      brand: null,
      description: null,
      servingAmount: 1,
      servingUnit: 'g',
      totalServings: 1,
      calories: 100,
      protein: 2,
      fat: 0,
      carbohydrates: 24,
      saturatedFat: null,
      transFat: null,
      sugar: null,
      fiber: null,
      sodium: null,
      isPublic: true,
      creatorId: null,
      parentId: null,
      imageUrl: null,
      syncStatus: 'pending_create',
    })
    const manager = mountManager(vi.fn().mockResolvedValue(true))
    const payload: CreateFoodData = {
      name: '地瓜',
      calories: 100,
      protein: 2,
      fat: 0,
      carbohydrates: 24,
    }

    await manager.state.submitFoodForm(payload, new File(['x'], 'a.png', { type: 'image/png' }))

    // 本機草稿沒有伺服器 id，不能附圖
    expect(manager.state.canAttachFoodImage.value).toBe(false)
    expect(mocks.uploadImage).not.toHaveBeenCalled()
    expect(mocks.createOffline).toHaveBeenCalledWith(
      expect.objectContaining({
        name: '地瓜',
        calories: 100,
        protein: 2,
        fat: 0,
        carbohydrates: 24,
        servingAmount: 1,
        servingUnit: 'g',
        totalServings: 1,
      }),
    )
    expect(mocks.submitForm).not.toHaveBeenCalled()
    manager.unmount()
  })

  it('本機優先模式預設排序比照食物庫：updated_at desc（最近更新在前）', async () => {
    mocks.listOffline.mockResolvedValue([
      {
        clientUuid: 'food-older',
        serverId: 20,
        name: '舊資料',
        brand: null,
        description: null,
        servingAmount: 100,
        servingUnit: 'g',
        totalServings: 1,
        calories: 100,
        protein: 10,
        fat: 1,
        carbohydrates: 5,
        saturatedFat: null,
        transFat: null,
        sugar: null,
        fiber: null,
        sodium: null,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        clientUuid: 'food-newer',
        serverId: 21,
        name: '新資料',
        brand: null,
        description: null,
        servingAmount: 100,
        servingUnit: 'g',
        totalServings: 1,
        calories: 100,
        protein: 10,
        fat: 1,
        carbohydrates: 5,
        saturatedFat: null,
        transFat: null,
        sugar: null,
        fiber: null,
        sodium: null,
        isPublic: true,
        creatorId: null,
        parentId: null,
        imageUrl: null,
        syncStatus: 'synced',
        updatedAt: '2026-07-01T00:00:00Z',
      },
    ])
    const manager = mountManager(vi.fn().mockResolvedValue(true))

    manager.state.openAddDialog('breakfast')
    await flushPromises()

    expect(manager.state.queryParams).toMatchObject({ sort_by: 'updated_at', order: 'desc' })
    expect(manager.state.foodList.value.map((f) => f.name)).toEqual(['新資料', '舊資料'])
    manager.unmount()
  })
})
