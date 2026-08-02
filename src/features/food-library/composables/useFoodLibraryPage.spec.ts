import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CreateFoodData, FoodItem } from '../types'
import { useFoodLibraryPage, type UseFoodLibraryPageReturn } from './useFoodLibraryPage'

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
  syncNow: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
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
    syncNow: mocks.syncNow,
  }),
}))

vi.mock('@/core/offline/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ shouldReadLocalMirror: mocks.shouldUseLocalMirror }),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { id: 1 } }),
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
    mocks.searchOffline.mockResolvedValue([])
    mocks.listOffline.mockResolvedValue([])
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

  it('openEdit 只跳提示，不呼叫線上 openEdit', async () => {
    const page = mountPage()
    await flushPromises()

    page.state.openEdit(createFood())

    expect(mocks.openEdit).not.toHaveBeenCalled()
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
})
