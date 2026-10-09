import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FoodCatalogMirrorRecord } from '../offline/types'
import type { CreateFoodData, FoodItem } from '../types'
import { useFoodLibraryPage, type UseFoodLibraryPageReturn } from './useFoodLibraryPage'

function createFoodRecord(
  overrides: Partial<FoodCatalogMirrorRecord> = {},
): FoodCatalogMirrorRecord {
  return {
    clientUuid: 'food-1',
    serverId: 20,
    name: '雞胸肉',
    brand: null,
    vendors: [],
    categoryId: null,
    categoryName: null,
    caffeine: null,
    allergens: null,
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
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

const mocks = vi.hoisted(() => ({
  useFoodList: vi.fn(),
  fetchFoods: vi.fn(),
  handleSearch: vi.fn(),
  changePage: vi.fn(),
  handleDelete: vi.fn(),
  openCreate: vi.fn(),
  openEdit: vi.fn(),
  submitForm: vi.fn(),
  searchOffline: vi.fn(),
  listOffline: vi.fn(),
  createOffline: vi.fn(),
  updateOffline: vi.fn(),
  syncNow: vi.fn(),
  getByClientUuid: vi.fn(),
  removeByClientUuid: vi.fn(),
  isFoodReferencedLocally: vi.fn(),
  confirmAndDelete: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
  // 刻意設成跟任何測試資料的 creatorId 都對不上（模擬 GET /v1/users/me 遺漏 id 欄位、
  // authStore.user.id 被 undefined 蓋掉的既有 bug），驗證 isMineLocally 不再依賴這個值。
  authUser: { id: undefined as number | undefined },
  hasModule: vi.fn(),
  uploadImage: vi.fn(),
  updateImageUrl: vi.fn(),
}))

vi.mock('./useFoodList', () => ({
  useFoodList: mocks.useFoodList,
}))

vi.mock('./useFoodCatalogSync', () => ({
  useFoodCatalogSync: () => ({
    isOnline: ref(true),
    isSyncing: ref(false),
    searchOffline: mocks.searchOffline,
    listOffline: mocks.listOffline,
    createOffline: mocks.createOffline,
    updateOffline: mocks.updateOffline,
    syncNow: mocks.syncNow,
  }),
}))

vi.mock('../offline/mirrorRepository', () => ({
  getByClientUuid: mocks.getByClientUuid,
  removeByClientUuid: mocks.removeByClientUuid,
  updateImageUrl: mocks.updateImageUrl,
}))

vi.mock('@/features/diet-log/offline/mirrorRepository', () => ({
  isFoodReferencedLocally: mocks.isFoodReferencedLocally,
  listUsedFoodServerIds: async () => new Set<number>(),
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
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
  useAuthStore: () => ({ user: mocks.authUser, hasModule: mocks.hasModule }),
}))

vi.mock('../api', () => ({
  foodItemAPI: { uploadImage: mocks.uploadImage },
}))

vi.mock('element-plus', () => ({
  ElMessage: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}))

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

interface Mounted {
  state: UseFoodLibraryPageReturn
  foodList: ReturnType<typeof ref<FoodItem[]>>
  editingFood: ReturnType<typeof ref<FoodItem | null>>
  unmount: () => void
}

function mountPage(): Mounted {
  const foodList = ref<FoodItem[]>([])
  const editingFood = ref<FoodItem | null>(null)
  mocks.useFoodList.mockReturnValue({
    foodList,
    totalItems: ref(0),
    queryParams: reactive({ keyword: '', page: 1, per_page: 12, scope: 'smart' }),
    fetchFoods: mocks.fetchFoods,
    handleSearch: mocks.handleSearch,
    changePage: mocks.changePage,
    handleDelete: mocks.handleDelete,
    isLoading: ref(false),
    showFormDialog: ref(false),
    editingFood,
    isFormSubmitting: ref(false),
    openCreate: mocks.openCreate,
    openEdit: mocks.openEdit,
    submitForm: mocks.submitForm,
  })

  let captured: UseFoodLibraryPageReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFoodLibraryPage()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useFoodLibraryPage did not initialize')
  return { state: captured, foodList, editingFood, unmount: () => wrapper.unmount() }
}

describe('useFoodLibraryPage（shouldReadLocalMirror = false：線上路徑）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.shouldUseLocalMirror.value = false
    mocks.authUser.id = undefined
    mocks.fetchFoods.mockResolvedValue(undefined)
    mocks.handleDelete.mockResolvedValue(true)
  })

  it('掛載時呼叫線上 fetchFoods，不查本地目錄快取', async () => {
    mountPage()
    await flushPromises()

    expect(mocks.fetchFoods).toHaveBeenCalledTimes(1)
    expect(mocks.listOffline).not.toHaveBeenCalled()
  })

  it('openEdit／handleDelete／submitForm 都委派線上 composable', async () => {
    const page = mountPage()
    const food = createFood()

    page.state.openEdit(food)
    expect(mocks.openEdit).toHaveBeenCalledWith(food)

    await page.state.handleDelete(food.id)
    expect(mocks.handleDelete).toHaveBeenCalledWith(food.id)

    const payload: CreateFoodData = {
      name: '地瓜',
      calories: 100,
      protein: 2,
      fat: 0,
      carbohydrates: 24,
    }
    await page.state.submitForm(payload)
    expect(mocks.submitForm).toHaveBeenCalledWith(payload)
    expect(mocks.createOffline).not.toHaveBeenCalled()
  })
})

describe('useFoodLibraryPage（shouldReadLocalMirror = true：離線瀏覽本機資料）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.shouldUseLocalMirror.value = true
    mocks.authUser.id = undefined
    mocks.searchOffline.mockResolvedValue([])
    mocks.listOffline.mockResolvedValue([])
    mocks.isFoodReferencedLocally.mockResolvedValue(false)
    mocks.confirmAndDelete.mockImplementation(async (run: () => Promise<boolean | void>) => {
      const outcome = await run()
      return outcome !== false
    })
  })

  it('掛載時查本地目錄快取（listOffline），不呼叫線上 fetchFoods', async () => {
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
    const page = mountPage()
    await flushPromises()

    expect(mocks.listOffline).toHaveBeenCalledTimes(1)
    expect(mocks.fetchFoods).not.toHaveBeenCalled()
    expect(page.state.foodList.value.map((f) => f.name)).toEqual(['雞胸肉'])
    page.unmount()
  })

  it('openEdit：已同步項目解析出真正的 serverId 後才呼叫線上 openEdit', async () => {
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'food-client-uuid-1', serverId: 42 }),
    ])
    const page = mountPage()
    await flushPromises()

    page.state.openEdit(createFood({ id: -123, client_uuid: 'food-client-uuid-1' }))

    expect(mocks.openEdit).toHaveBeenCalledWith(
      expect.objectContaining({ id: 42, client_uuid: 'food-client-uuid-1' }),
    )
  })

  it('openEdit：本機草稿（serverId 為 null）維持原本的合成 id，讓 submitForm 走本機編輯', async () => {
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'food-client-uuid-1', serverId: null }),
    ])
    const page = mountPage()
    await flushPromises()

    page.state.openEdit(createFood({ id: -123, client_uuid: 'food-client-uuid-1' }))

    expect(mocks.openEdit).toHaveBeenCalledWith(
      expect.objectContaining({ id: -123, client_uuid: 'food-client-uuid-1' }),
    )
  })

  it('handleDelete 只跳提示並回傳 false，不呼叫線上 handleDelete', async () => {
    const page = mountPage()
    await flushPromises()

    const result = await page.state.handleDelete(1)

    expect(result).toBe(false)
    expect(mocks.handleDelete).not.toHaveBeenCalled()
  })

  it('新增時改呼叫 createOffline（本機儲存，未同步），不打線上 API', async () => {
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
    const page = mountPage()
    await flushPromises()
    const payload: CreateFoodData = {
      name: '地瓜',
      calories: 100,
      protein: 2,
      fat: 0,
      carbohydrates: 24,
    }

    await page.state.submitForm(payload)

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
  })

  it('編輯既有項目時（editingFood 已設定）仍委派線上 submitForm', async () => {
    const page = mountPage()
    await flushPromises()
    page.editingFood.value = createFood({ id: 5 })
    const payload: CreateFoodData = {
      name: '雞胸肉',
      calories: 165,
      protein: 31,
      fat: 3.6,
      carbohydrates: 0,
    }

    await page.state.submitForm(payload)

    expect(mocks.submitForm).toHaveBeenCalledWith(payload)
    expect(mocks.createOffline).not.toHaveBeenCalled()
  })

  it('submitForm：editingFood.id 為負（本機草稿）時走本機編輯，不呼叫線上 submitForm', async () => {
    const page = mountPage()
    await flushPromises()
    page.editingFood.value = createFood({ id: -123, client_uuid: 'draft-1' })
    const payload: CreateFoodData = {
      name: '改名後的地瓜',
      calories: 110,
      protein: 2,
      fat: 0,
      carbohydrates: 25,
    }

    await page.state.submitForm(payload)

    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'draft-1',
      expect.objectContaining({ name: '改名後的地瓜', calories: 110 }),
    )
    expect(mocks.submitForm).not.toHaveBeenCalled()
  })

  it('submitForm：已同步項目線上編輯成功後，直接 patch 本機鏡像那一列，不用再打一次同步 API', async () => {
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'synced-1', serverId: 42 }),
    ])
    const page = mountPage()
    await flushPromises()
    page.state.openEdit(createFood({ id: -999, client_uuid: 'synced-1' }))
    // useFoodList.ts 的 openEdit 真正實作會把傳入的 food 存進 editingFood；useFoodList 整支在這裡
    // 被 mock 掉，呼叫 mocks.openEdit 不會有這個副作用，手動模擬同一件事才能繼續測 submitForm
    page.editingFood.value = createFood({ id: 42, client_uuid: 'synced-1' })
    const payload: CreateFoodData = {
      name: '線上編輯後的名稱',
      calories: 200,
      protein: 10,
      fat: 5,
      carbohydrates: 20,
    }

    await page.state.submitForm(payload)

    expect(mocks.submitForm).toHaveBeenCalledWith(payload)
    expect(mocks.updateOffline).toHaveBeenCalledWith(
      'synced-1',
      expect.objectContaining({ name: '線上編輯後的名稱', calories: 200 }),
    )
    // 送出後要重新讀一次本機快取，讓畫面反映剛 patch 過的內容
    expect(mocks.listOffline).toHaveBeenCalledTimes(2)
  })

  it('submitForm：本機模式開過 A 的編輯框後切回線上模式，編輯 B 成功時不會把 B 的內容 patch 到 A', async () => {
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'synced-1', serverId: 42 }),
    ])
    const page = mountPage()
    await flushPromises()
    // 本機模式開 A 的編輯框後取消（沒送出）
    page.state.openEdit(createFood({ id: -999, client_uuid: 'synced-1' }))
    // 伺服器恢復可用，頁面切回線上模式後改編輯 B
    mocks.shouldUseLocalMirror.value = false
    const foodB = createFood({ id: 55, client_uuid: 'online-b' })
    page.state.openEdit(foodB)
    page.editingFood.value = foodB

    await page.state.submitForm({
      name: 'B 的新名稱',
      calories: 300,
      protein: 1,
      fat: 1,
      carbohydrates: 1,
    })

    expect(mocks.submitForm).toHaveBeenCalledTimes(1)
    expect(mocks.updateOffline).not.toHaveBeenCalled()
  })

  it('submitForm：已同步項目線上編輯失敗（表單仍開著）時，不 patch 本機鏡像', async () => {
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'synced-1', serverId: 42 }),
    ])
    const page = mountPage()
    await flushPromises()
    page.state.openEdit(createFood({ id: -999, client_uuid: 'synced-1' }))
    page.editingFood.value = createFood({ id: 42, client_uuid: 'synced-1' })
    // useFoodList.ts 的 submitForm 失敗時不會把 showFormDialog 設回 false；這裡手動模擬那個結果
    page.state.showFormDialog.value = true
    const payload: CreateFoodData = {
      name: '不會被套用的名稱',
      calories: 999,
      protein: 1,
      fat: 1,
      carbohydrates: 1,
    }

    await page.state.submitForm(payload)

    expect(mocks.updateOffline).not.toHaveBeenCalled()
  })

  it('本機優先模式排序：依 sort_by/order 對 updated_at／calories／protein 排序，對照 FoodListToolbar.vue 實際會送出的 3 種選項', async () => {
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({
        clientUuid: 'a',
        name: 'A',
        calories: 100,
        protein: 30,
        updatedAt: '2026-01-01T00:00:00Z',
      }),
      createFoodRecord({
        clientUuid: 'b',
        name: 'B',
        calories: 300,
        protein: 10,
        updatedAt: '2026-03-01T00:00:00Z',
      }),
      createFoodRecord({
        clientUuid: 'c',
        name: 'C',
        calories: 200,
        protein: 20,
        updatedAt: '2026-02-01T00:00:00Z',
      }),
    ])
    const page = mountPage()
    await flushPromises()

    // 預設 updated_at desc（最近更新在前）
    expect(page.state.foodList.value.map((f) => f.client_uuid)).toEqual(['b', 'c', 'a'])

    page.state.queryParams.sort_by = 'calories'
    page.state.queryParams.order = 'asc'
    page.state.handleSearch()
    await flushPromises()
    expect(page.state.foodList.value.map((f) => f.client_uuid)).toEqual(['a', 'c', 'b'])

    page.state.queryParams.sort_by = 'protein'
    page.state.queryParams.order = 'desc'
    page.state.handleSearch()
    await flushPromises()
    expect(page.state.foodList.value.map((f) => f.client_uuid)).toEqual(['a', 'c', 'b'])
  })

  it('本機優先模式排序：updated_at 缺值的舊資料當最舊處理，不會排序時噴例外', async () => {
    const missingDate = createFoodRecord({ clientUuid: 'missing-date' })
    // 本次排序功能上線前就存在、還沒被下一次 pull/push/patch 覆蓋過的舊資料，Dexie 是無 schema
    // 儲存，實際可能真的缺這個欄位；用 delete 模擬，而不是型別上假裝允許 undefined。
    delete (missingDate as Partial<FoodCatalogMirrorRecord>).updatedAt
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'has-date', updatedAt: '2026-01-01T00:00:00Z' }),
      missingDate,
    ])
    const page = mountPage()
    await flushPromises()

    expect(page.state.foodList.value.map((f) => f.client_uuid)).toEqual([
      'has-date',
      'missing-date',
    ])
  })

  it('scope 篩選不依賴 authStore.user.id：私人項目與本機草稿一律算「我的」', async () => {
    // authUser.id 維持 beforeEach 設的 undefined，模擬 GET /v1/users/me 遺漏 id 的既有 bug；
    // pull sync 已經只會同步「公開項目 OR 自己的私人項目」下來，所以私人項目一定是自己的。
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'public-other', isPublic: true, creatorId: 999 }),
      createFoodRecord({ clientUuid: 'private-mine', isPublic: false, creatorId: 5 }),
      createFoodRecord({
        clientUuid: 'draft-mine',
        serverId: null,
        isPublic: true,
        creatorId: null,
        syncStatus: 'pending_create',
      }),
    ])
    const page = mountPage()
    await flushPromises()

    page.state.queryParams.scope = 'mine'
    page.state.handleSearch()
    await flushPromises()
    expect(page.state.foodList.value.map((f) => f.client_uuid).sort()).toEqual(
      ['draft-mine', 'private-mine'].sort(),
    )

    // all scope 是「所有公開」∪「我的私人」的聯集：public-other／draft-mine 透過 is_public 進來，
    // private-mine 則是透過「我的私人」這半段進來，不會因為是私人就被排除在 all 之外。
    page.state.queryParams.scope = 'all'
    page.state.handleSearch()
    await flushPromises()
    expect(page.state.foodList.value.map((f) => f.client_uuid).sort()).toEqual(
      ['draft-mine', 'private-mine', 'public-other'].sort(),
    )

    page.unmount()
  })

  it('smart：同一建立者大量公開資料較新時，私人 Fork 仍在第一頁', async (): Promise<void> => {
    mocks.authUser.id = 5
    const imported = Array.from(
      { length: 25 },
      (_: unknown, index: number): FoodCatalogMirrorRecord =>
        createFoodRecord({
          clientUuid: `imported-${index}`,
          serverId: 200 + index,
          creatorId: 5,
          updatedAt: '2026-01-03T00:00:00Z',
        }),
    )
    mocks.listOffline.mockResolvedValue([
      ...imported,
      createFoodRecord({
        clientUuid: 'my-fork',
        serverId: 101,
        isPublic: false,
        creatorId: 5,
        parentId: 50,
        updatedAt: '2026-01-01T00:00:00Z',
      }),
      createFoodRecord({
        clientUuid: 'forked-source',
        serverId: 50,
        creatorId: 5,
      }),
    ])
    const page = mountPage()
    await flushPromises()

    expect(page.state.totalItems.value).toBe(26)
    expect(page.state.foodList.value[0]!.client_uuid).toBe('my-fork')
    expect(page.state.foodList.value).toHaveLength(12)
    page.state.changePage(2)
    expect(page.state.foodList.value[0]!.client_uuid).toBe('imported-13')
    page.state.queryParams.mine_first = false
    page.state.changePage(1)
    expect(page.state.foodList.value[0]!.client_uuid).toBe('imported-24')
    page.unmount()
  })

  it('smart scope 對照後端 _filter_smart_scope：我的私人項目 + 排除掉我已經 fork 過來源的公開項目', async () => {
    mocks.listOffline.mockResolvedValue([
      // 我自己 fork 出來的私人項目，parentId 指向下面那筆「已被我 fork」的公開來源
      createFoodRecord({
        clientUuid: 'my-fork',
        serverId: 101,
        isPublic: false,
        creatorId: 5,
        parentId: 50,
      }),
      // 這筆公開項目已經被我 fork 過（serverId === my-fork 的 parentId），smart 應該排除它
      createFoodRecord({ clientUuid: 'forked-source', serverId: 50, isPublic: true, creatorId: 1 }),
      // 這筆公開項目我還沒 fork 過，smart 應該保留
      createFoodRecord({ clientUuid: 'not-forked', serverId: 60, isPublic: true, creatorId: 1 }),
    ])
    const page = mountPage()
    await flushPromises()

    // 預設就是 smart（見 localQueryParams 初始值），不用再切
    expect(page.state.foodList.value.map((f) => f.client_uuid).sort()).toEqual(
      ['my-fork', 'not-forked'].sort(),
    )

    page.unmount()
  })

  it('mine scope 對照後端 _filter_mine_scope：我的私人 + 自己建立但還沒被自己 fork 過的公開項目（authStore.user.id 可靠時）', async () => {
    mocks.authUser.id = 5
    mocks.listOffline.mockResolvedValue([
      // 舊資料：建立即分支邏輯上線前，自己建立的公開項目，至今還沒被自己 fork 過
      createFoodRecord({
        clientUuid: 'my-public-unforked',
        serverId: 70,
        isPublic: true,
        creatorId: 5,
      }),
      // 別人建立的公開項目，即使 authStore.user.id 可靠也不該算進 mine
      createFoodRecord({
        clientUuid: 'other-public',
        serverId: 71,
        isPublic: true,
        creatorId: 999,
      }),
      createFoodRecord({ clientUuid: 'my-private', serverId: 72, isPublic: false, creatorId: 5 }),
    ])
    const page = mountPage()
    await flushPromises()

    page.state.queryParams.scope = 'mine'
    page.state.handleSearch()
    await flushPromises()
    expect(page.state.foodList.value.map((f) => f.client_uuid).sort()).toEqual(
      ['my-private', 'my-public-unforked'].sort(),
    )

    page.unmount()
  })

  it('handleDelete：從未推送且沒有本機飲食紀錄引用的草稿，確認後直接刪除本機列', async () => {
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'draft-1', serverId: null, syncStatus: 'pending_create' }),
    ])
    mocks.isFoodReferencedLocally.mockResolvedValue(false)
    mocks.getByClientUuid.mockResolvedValue(
      createFoodRecord({ clientUuid: 'draft-1', serverId: null, syncStatus: 'pending_create' }),
    )
    const page = mountPage()
    await flushPromises()
    const id = page.state.foodList.value[0]!.id

    const result = await page.state.handleDelete(id)

    expect(result).toBe(true)
    expect(mocks.confirmAndDelete).toHaveBeenCalledTimes(1)
    expect(mocks.removeByClientUuid).toHaveBeenCalledWith('draft-1')
    expect(mocks.listOffline).toHaveBeenCalledTimes(2) // 初次載入 + 刪除後 refreshLocal
  })

  it('handleDelete：已同步項目改走線上刪除（用真正的 serverId），成功後同步移除本機快取那一列', async () => {
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'synced-1', serverId: 99, syncStatus: 'synced' }),
    ])
    mocks.handleDelete.mockResolvedValue(true)
    const page = mountPage()
    await flushPromises()
    const id = page.state.foodList.value[0]!.id

    const result = await page.state.handleDelete(id)

    expect(result).toBe(true)
    expect(mocks.handleDelete).toHaveBeenCalledWith(99)
    expect(mocks.removeByClientUuid).toHaveBeenCalledWith('synced-1')
  })

  it('handleDelete：已同步項目線上刪除失敗（或使用者取消）時，不動本機快取', async () => {
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'synced-1', serverId: 99, syncStatus: 'synced' }),
    ])
    mocks.handleDelete.mockResolvedValue(false)
    const page = mountPage()
    await flushPromises()
    const id = page.state.foodList.value[0]!.id

    const result = await page.state.handleDelete(id)

    expect(result).toBe(false)
    expect(mocks.removeByClientUuid).not.toHaveBeenCalled()
  })

  it('handleDelete：從未推送但被本機飲食紀錄引用中的草稿，不允許離線刪除', async () => {
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({
        clientUuid: 'draft-in-use',
        serverId: null,
        syncStatus: 'pending_create',
      }),
    ])
    mocks.isFoodReferencedLocally.mockResolvedValue(true)
    const page = mountPage()
    await flushPromises()
    const id = page.state.foodList.value[0]!.id

    const result = await page.state.handleDelete(id)

    expect(result).toBe(false)
    expect(mocks.confirmAndDelete).not.toHaveBeenCalled()
    expect(mocks.removeByClientUuid).not.toHaveBeenCalled()
  })
})

describe('useFoodLibraryPage（canUploadImage／handleUploadImage）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetchFoods.mockResolvedValue(undefined)
  })

  it('線上模式且 FOOD_LIB／FILES 都開通時可以上傳圖片', async () => {
    mocks.shouldUseLocalMirror.value = false
    mocks.hasModule.mockReturnValue(true)
    const page = mountPage()
    await flushPromises()

    expect(page.state.canUploadImage('any-client-uuid')).toBe(true)
  })

  it('線上模式但缺其中一個模組時不能上傳圖片', async () => {
    mocks.shouldUseLocalMirror.value = false
    mocks.hasModule.mockImplementation((code: string) => code === 'FOOD_LIB')
    const page = mountPage()
    await flushPromises()

    expect(page.state.canUploadImage('any-client-uuid')).toBe(false)
  })

  it('本機優先模式下，還沒推送的本機草稿（serverId 為 null）不能上傳圖片', async () => {
    mocks.shouldUseLocalMirror.value = true
    mocks.hasModule.mockReturnValue(true)
    mocks.listOffline.mockResolvedValue([
      createFoodRecord({ clientUuid: 'draft-1', serverId: null }),
    ])
    const page = mountPage()
    await flushPromises()

    expect(page.state.canUploadImage('draft-1')).toBe(false)
  })

  it('本機優先模式下，已同步項目（有真正的 serverId）可以上傳圖片', async () => {
    mocks.shouldUseLocalMirror.value = true
    mocks.hasModule.mockReturnValue(true)
    mocks.listOffline.mockResolvedValue([createFoodRecord({ clientUuid: 'food-1', serverId: 20 })])
    const page = mountPage()
    await flushPromises()

    expect(page.state.canUploadImage('food-1')).toBe(true)
  })

  it('線上模式：handleUploadImage 委派 foodItemAPI.uploadImage，成功後樂觀更新對應項目', async () => {
    mocks.shouldUseLocalMirror.value = false
    mocks.hasModule.mockReturnValue(true)
    mocks.uploadImage.mockResolvedValue({
      result: true,
      data: { id: 9, url: '/uploads/new.png', filename: 'photo.png' },
    })
    const page = mountPage()
    await flushPromises()
    page.foodList.value = [createFood({ id: 1 })]

    await page.state.handleUploadImage(1, new File(['bytes'], 'photo.png', { type: 'image/png' }))

    expect(mocks.uploadImage).toHaveBeenCalledWith(1, expect.any(File))
    expect(page.foodList.value[0]?.image_url).toBe('/uploads/new.png')
    expect(mocks.updateImageUrl).not.toHaveBeenCalled()
  })

  it('本機優先模式：handleUploadImage 換成真正的 serverId 上傳，成功後 patch 回本機鏡像', async () => {
    mocks.shouldUseLocalMirror.value = true
    mocks.hasModule.mockReturnValue(true)
    mocks.listOffline.mockResolvedValue([createFoodRecord({ clientUuid: 'food-1', serverId: 20 })])
    mocks.uploadImage.mockResolvedValue({
      result: true,
      data: { id: 20, url: '/uploads/new.png', filename: 'photo.png' },
    })
    const page = mountPage()
    await flushPromises()
    const localId = page.state.foodList.value[0]?.id
    if (localId === undefined) throw new Error('local food list is empty')

    await page.state.handleUploadImage(
      localId,
      new File(['bytes'], 'photo.png', { type: 'image/png' }),
    )

    expect(mocks.uploadImage).toHaveBeenCalledWith(20, expect.any(File))
    expect(mocks.updateImageUrl).toHaveBeenCalledWith('food-1', '/uploads/new.png')
    expect(mocks.listOffline).toHaveBeenCalledTimes(2)
  })
})
