import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, reactive, ref, shallowRef, type ShallowRef } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseAdminShopCategoryReturn } from '../composables/useAdminShopCategory'
import type { UseAdminShopProductReturn } from '../composables/useAdminShopProduct'
import type { UseAdminShopShippingMethodReturn } from '../composables/useAdminShopShippingMethod'
import { ElButtonStub, SlotStub } from '../test/componentStubs'
import type {
  AdminProduct,
  AdminProductCategory,
  AdminProductCreate,
  ProductCategoryFormValue,
  AdminShippingMethod,
  ShippingMethodFormValue,
} from '../types'
import AdminShopView from './AdminShopView.vue'

const mocks = vi.hoisted(() => ({
  categoryState: vi.fn<() => UseAdminShopCategoryReturn>(),
  productState: vi.fn<() => UseAdminShopProductReturn>(),
  shippingState: vi.fn<() => UseAdminShopShippingMethodReturn>(),
  fetchShippingMethods: vi.fn(),
  createShippingMethod: vi.fn(),
  updateShippingMethod: vi.fn(),
  deleteShippingMethod: vi.fn(),
  fetchCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  fetchProducts: vi.fn(),
  searchProducts: vi.fn(),
  changePage: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
  confirmDiscardChanges: vi.fn(),
  uploadImages: vi.fn(),
}))
vi.mock('../composables/useAdminShopCategory', () => ({
  useAdminShopCategory: mocks.categoryState,
}))
vi.mock('../composables/useAdminShopProduct', () => ({
  useAdminShopProduct: mocks.productState,
}))
vi.mock('../composables/useAdminShopShippingMethod', () => ({
  useAdminShopShippingMethod: mocks.shippingState,
}))
vi.mock('../composables/useAdminShopImageUpload', () => ({
  useAdminShopImageUpload: () => ({ isUploading: ref(true), uploadImages: mocks.uploadImages }),
}))

const category: AdminProductCategory = { id: 2, name: '冷凍食品', sort_order: 2, is_active: false }
const categoryValue: ProductCategoryFormValue = { name: '五金材料', sort_order: 3, is_active: true }
const shippingMethod: AdminShippingMethod = {
  id: 8,
  name: '冷凍宅配',
  kind: 'home_delivery',
  store_brand: null,
  fee: 150,
  free_shipping_threshold: 1200,
  sort_order: 2,
  is_active: true,
}
const shippingValue: ShippingMethodFormValue = {
  name: '超商取貨',
  kind: 'store_pickup',
  store_brand: 'family_mart',
  fee: 60,
  free_shipping_threshold: null,
  sort_order: 3,
  is_active: false,
}
const product: AdminProduct = {
  id: 5,
  category_id: 2,
  category_name: '冷凍食品',
  name: '水餃',
  description: '',
  is_listed: true,
  variants: [
    { id: 10, name: '韭菜', price: 180, is_listed: true, sort_order: 0 },
    { id: 11, name: '高麗菜', price: 200, is_listed: true, sort_order: 1 },
  ],
  images: [{ file_id: 7, url: '/v1/files/public/a.png', sort_order: 0 }],
  created_at: '2026-11-11T00:00:00Z',
  updated_at: '2026-11-11T00:00:00Z',
}
const productPayload: AdminProductCreate = {
  category_id: 2,
  name: '水餃',
  description: '',
  is_listed: false,
  variants: [{ name: '韭菜', price: 180, is_listed: true }],
  image_file_ids: [],
}

type ShopRow = AdminProduct | AdminProductCategory | AdminShippingMethod
let pendingRow: ShopRow = product
let currentRow: ShallowRef<ShopRow> = shallowRef(product)

/** 依目前分頁提供對應的列：商品分頁給商品列，切到分類分頁後改給分類列 */
const RowColumnStub = defineComponent({
  name: 'ElTableColumn',
  setup(_, { slots }) {
    return () => h('div', slots.default?.({ row: currentRow.value }))
  },
})

interface States {
  category: UseAdminShopCategoryReturn
  product: UseAdminShopProductReturn
  shipping: UseAdminShopShippingMethodReturn
}

function setStates(): States {
  const categoryState: UseAdminShopCategoryReturn = {
    isLoading: ref(false),
    isSubmitting: ref(false),
    categories: ref([category]),
    fetchCategories: mocks.fetchCategories,
    createCategory: mocks.createCategory,
    updateCategory: mocks.updateCategory,
    deleteCategory: mocks.deleteCategory,
  }
  const productState: UseAdminShopProductReturn = {
    isLoading: ref(false),
    loadError: ref(false),
    isSubmitting: ref(false),
    products: ref([product]),
    total: ref(1),
    queryParams: reactive({ page: 1, per_page: 10, category_id: null, is_listed: null }),
    fetchData: mocks.fetchProducts,
    handleSearch: mocks.searchProducts,
    changePage: mocks.changePage,
    createProduct: mocks.createProduct,
    updateProduct: mocks.updateProduct,
    deleteProduct: mocks.deleteProduct,
    confirmDiscardChanges: mocks.confirmDiscardChanges,
  }
  mocks.categoryState.mockReturnValue(categoryState)
  mocks.productState.mockReturnValue(productState)
  const shippingState: UseAdminShopShippingMethodReturn = {
    isLoading: ref(false),
    loadError: ref(false),
    isSubmitting: ref(false),
    shippingMethods: ref([shippingMethod]),
    fetchShippingMethods: mocks.fetchShippingMethods,
    createShippingMethod: mocks.createShippingMethod,
    updateShippingMethod: mocks.updateShippingMethod,
    deleteShippingMethod: mocks.deleteShippingMethod,
  }
  mocks.shippingState.mockReturnValue(shippingState)
  return { category: categoryState, product: productState, shipping: shippingState }
}

/** 表格欄位替身只能帶一列：分類分頁的測試以 startTab 先切好分頁，避免商品欄位拿到分類列 */
function mountView(row: ShopRow = product): ReturnType<typeof mount> {
  const rowRef = shallowRef<ShopRow>(product)
  pendingRow = row
  currentRow = rowRef
  if ('variants' in row) rowRef.value = row
  return mount(AdminShopView, {
    global: {
      stubs: {
        BasePageHeader: true,
        BaseLoading: true,
        BaseLoadError: true,
        BaseEmptyState: true,
        BasePagination: true,
        AdminShopCategoryFormDialog: true,
        AdminShopProductFormDialog: true,
        AdminShopShippingMethodFormDialog: true,
        ElRadioGroup: { name: 'ElRadioGroup', template: '<div><slot /></div>' },
        ElRadioButton: true,
        ElSelect: true,
        ElOption: true,
        ElButton: ElButtonStub,
        ElSwitch: true,
        ElTable: SlotStub,
        ElTableColumn: RowColumnStub,
      },
    },
  })
}

function productDialog(wrapper: ReturnType<typeof mount>): Omit<VueWrapper, 'exists'> {
  return wrapper.getComponent({ name: 'AdminShopProductFormDialog' })
}
function categoryDialog(wrapper: ReturnType<typeof mount>): Omit<VueWrapper, 'exists'> {
  return wrapper.getComponent({ name: 'AdminShopCategoryFormDialog' })
}
function shippingDialog(wrapper: ReturnType<typeof mount>): Omit<VueWrapper, 'exists'> {
  return wrapper.getComponent({ name: 'AdminShopShippingMethodFormDialog' })
}
async function switchToShippingTab(wrapper: ReturnType<typeof mount>): Promise<void> {
  currentRow.value = pendingRow
  wrapper.getComponent({ name: 'ElRadioGroup' }).vm.$emit('update:modelValue', 'shipping')
  await flushPromises()
}
async function switchToCategoryTab(wrapper: ReturnType<typeof mount>): Promise<void> {
  currentRow.value = pendingRow
  wrapper.getComponent({ name: 'ElRadioGroup' }).vm.$emit('update:modelValue', 'category')
  await flushPromises()
}

enableAutoUnmount(afterEach)

describe('AdminShopView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createCategory.mockResolvedValue(true)
    mocks.updateCategory.mockResolvedValue(true)
    mocks.createProduct.mockResolvedValue(true)
    mocks.updateProduct.mockResolvedValue(true)
    mocks.createShippingMethod.mockResolvedValue(true)
    mocks.updateShippingMethod.mockResolvedValue(true)
  })

  it('預設顯示商品分頁：封面、價格範圍與分頁；掛載時讀取分類供篩選與表單使用', () => {
    setStates()
    const wrapper = mountView()
    expect(mocks.fetchCategories).toHaveBeenCalledOnce()
    expect(wrapper.get('button').text()).toBe('新增商品')
    expect(wrapper.get('img').attributes('src')).toContain('/v1/files/public/a.png')
    expect(wrapper.text()).toContain('$180 – $200')
    expect(wrapper.getComponent({ name: 'BasePagination' }).attributes()).toMatchObject({
      total: '1',
      'page-size': '10',
      'current-page': '1',
    })
    expect(productDialog(wrapper).vm.$attrs.categories).toEqual([category])
    expect(productDialog(wrapper).vm.$attrs['upload-images']).toBe(mocks.uploadImages)
    expect(productDialog(wrapper).attributes('uploading')).toBe('true')
  })

  it('單一價格不顯示範圍，沒有圖片或規格時顯示替代文字', () => {
    const states = setStates()
    const single = { ...product, images: [], variants: [product.variants[0]!] }
    states.product.products.value = [single]
    expect(mountView(single).text()).toContain('$180')
    const empty = { ...product, images: [], variants: [] }
    states.product.products.value = [empty]
    const wrapper = mountView(empty)
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('無圖')
    expect(wrapper.text()).toContain('—')
  })

  it('商品清單區分載入中、載入失敗與沒有資料，並提供重試、篩選與換頁', async () => {
    const states = setStates()
    states.product.products.value = []
    states.product.total.value = 0
    states.product.isLoading.value = true
    const wrapper = mountView()
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'BasePagination' }).exists()).toBe(false)

    states.product.isLoading.value = false
    await flushPromises()
    expect(wrapper.getComponent({ name: 'BaseEmptyState' }).attributes('title')).toBe('還沒有商品')
    states.product.loadError.value = true
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(false)
    wrapper.getComponent({ name: 'BaseLoadError' }).vm.$emit('retry')
    expect(mocks.fetchProducts).toHaveBeenCalledOnce()

    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    selects[0]!.vm.$emit('update:modelValue', 2)
    selects[0]!.vm.$emit('change', 2)
    selects[1]!.vm.$emit('update:modelValue', false)
    selects[1]!.vm.$emit('change', false)
    expect(states.product.queryParams).toMatchObject({ category_id: 2, is_listed: false })
    expect(mocks.searchProducts).toHaveBeenCalledTimes(2)

    states.product.total.value = 30
    await flushPromises()
    wrapper.getComponent({ name: 'BasePagination' }).vm.$emit('change', 3)
    expect(mocks.changePage).toHaveBeenCalledWith(3)
  })

  it('新增商品失敗保留對話框供重試，成功才關閉', async () => {
    setStates()
    const wrapper = mountView()
    await wrapper.get('button').trigger('click')
    expect(productDialog(wrapper).attributes('modelvalue')).toBe('true')
    expect(productDialog(wrapper).vm.$attrs.product).toBeNull()
    mocks.createProduct.mockResolvedValueOnce(false)
    productDialog(wrapper).vm.$emit('submit', productPayload)
    await flushPromises()
    expect(mocks.createProduct).toHaveBeenCalledWith(productPayload)
    expect(productDialog(wrapper).attributes('modelvalue')).toBe('true')
    productDialog(wrapper).vm.$emit('submit', productPayload)
    await flushPromises()
    expect(productDialog(wrapper).attributes('modelvalue')).toBe('false')
  })

  it('編輯商品帶入該列並更新；切換上架與刪除保留正確目標', async () => {
    const states = setStates()
    states.product.isSubmitting.value = true
    const wrapper = mountView()
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(productDialog(wrapper).vm.$attrs.product).toEqual(product)
    expect(productDialog(wrapper).attributes('loading')).toBe('true')
    productDialog(wrapper).vm.$emit('submit', productPayload)
    await flushPromises()
    expect(mocks.updateProduct).toHaveBeenCalledWith(5, productPayload)
    wrapper.getComponent({ name: 'ElSwitch' }).vm.$emit('change', false)
    await flushPromises()
    expect(mocks.updateProduct).toHaveBeenLastCalledWith(5, { is_listed: false })
    await wrapper.findAll('button')[2]!.trigger('click')
    expect(mocks.deleteProduct).toHaveBeenCalledWith(product)
  })

  it('商品表單有未儲存變更時，確認放棄才關閉', async () => {
    setStates()
    const wrapper = mountView()
    await wrapper.get('button').trigger('click')
    mocks.confirmDiscardChanges.mockResolvedValueOnce(false)
    productDialog(wrapper).vm.$emit('discard-request')
    await flushPromises()
    expect(productDialog(wrapper).attributes('modelvalue')).toBe('true')
    mocks.confirmDiscardChanges.mockResolvedValueOnce(true)
    productDialog(wrapper).vm.$emit('discard-request')
    await flushPromises()
    expect(productDialog(wrapper).attributes('modelvalue')).toBe('false')
  })

  it('分類分頁：載入與寫入共用遮罩，只在載入完成後顯示空狀態', async () => {
    const states = setStates()
    states.category.categories.value = []
    states.category.isLoading.value = true
    const wrapper = mountView(category)
    await switchToCategoryTab(wrapper)
    expect(wrapper.get('button').text()).toBe('新增分類')
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(false)

    states.category.isLoading.value = false
    await flushPromises()
    expect(wrapper.getComponent({ name: 'BaseEmptyState' }).attributes('title')).toBe(
      '還沒有商品分類',
    )
    states.category.isSubmitting.value = true
    await flushPromises()
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(categoryDialog(wrapper).attributes('loading')).toBe('true')
  })

  it('新增分類失敗保留對話框，成功才關閉並重讀商品清單', async () => {
    setStates()
    const wrapper = mountView(category)
    await switchToCategoryTab(wrapper)
    await wrapper.get('button').trigger('click')
    expect(categoryDialog(wrapper).attributes('modelvalue')).toBe('true')
    expect(categoryDialog(wrapper).attributes('edit-data')).toBeUndefined()
    mocks.createCategory.mockResolvedValueOnce(false)
    categoryDialog(wrapper).vm.$emit('submit', categoryValue)
    await flushPromises()
    expect(mocks.createCategory).toHaveBeenCalledWith(categoryValue)
    expect(categoryDialog(wrapper).attributes('modelvalue')).toBe('true')
    expect(mocks.fetchProducts).not.toHaveBeenCalled()
    categoryDialog(wrapper).vm.$emit('submit', categoryValue)
    await flushPromises()
    expect(categoryDialog(wrapper).attributes('modelvalue')).toBe('false')
    expect(mocks.fetchProducts).toHaveBeenCalledOnce()
  })

  it('編輯分類帶入該列並更新；切換啟用與刪除保留正確目標，重開新增清除編輯資料', async () => {
    setStates()
    const wrapper = mountView(category)
    await switchToCategoryTab(wrapper)
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(categoryDialog(wrapper).vm.$attrs['edit-data']).toEqual({
      name: category.name,
      sort_order: 2,
      is_active: false,
    })
    categoryDialog(wrapper).vm.$emit('submit', categoryValue)
    await flushPromises()
    expect(mocks.updateCategory).toHaveBeenCalledWith(2, categoryValue)
    wrapper.getComponent({ name: 'ElSwitch' }).vm.$emit('change', true)
    await flushPromises()
    expect(mocks.updateCategory).toHaveBeenLastCalledWith(2, { is_active: true })
    await wrapper.findAll('button')[2]!.trigger('click')
    expect(mocks.deleteCategory).toHaveBeenCalledWith(category)
    await wrapper.get('button').trigger('click')
    expect(categoryDialog(wrapper).vm.$attrs['edit-data']).toBeNull()
  })

  it('貨運方式第三分頁顯示 NT$ 整數、種類、品牌與免運門檻，不分頁', async () => {
    setStates()
    const wrapper = mountView(shippingMethod)
    expect(
      wrapper.findAllComponents({ name: 'ElRadioButton' }).map((tab) => tab.attributes('label')),
    ).toEqual(['商品', '分類', '貨運方式'])
    await switchToShippingTab(wrapper)
    expect(wrapper.get('button').text()).toBe('新增貨運方式')
    expect(wrapper.text()).toContain('宅配')
    expect(wrapper.text()).toContain('NT$ 150')
    expect(wrapper.text()).toContain('滿 NT$ 1,200 免運')
    expect(wrapper.text()).toContain('—')
    expect(wrapper.findComponent({ name: 'BasePagination' }).exists()).toBe(false)
  })

  it.each([
    ['seven_eleven', '7-ELEVEN'],
    ['family_mart', '全家'],
    ['hi_life', '萊爾富'],
    ['ok_mart', 'OK'],
  ] as const)('貨運列表顯示超商品牌 %s 與無免運門檻', async (brand, label) => {
    setStates()
    const wrapper = mountView({
      ...shippingMethod,
      kind: 'store_pickup',
      store_brand: brand,
      free_shipping_threshold: null,
    })
    await switchToShippingTab(wrapper)
    expect(wrapper.text()).toContain('超商取貨')
    expect(wrapper.text()).toContain(label)
    expect(wrapper.text()).toContain('—')
    expect(wrapper.text()).not.toContain('免運')
  })

  it('貨運免運門檻 0 顯示滿 NT$ 0 免運', async () => {
    setStates()
    const wrapper = mountView({ ...shippingMethod, fee: 0, free_shipping_threshold: 0 })
    await switchToShippingTab(wrapper)
    expect(wrapper.text()).toContain('滿 NT$ 0 免運')
  })

  it('貨運清單區分載入、錯誤與空狀態並可重試，寫入時顯示遮罩', async () => {
    const states = setStates()
    states.shipping.shippingMethods.value = []
    states.shipping.isLoading.value = true
    const wrapper = mountView(shippingMethod)
    await switchToShippingTab(wrapper)
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(false)
    states.shipping.isLoading.value = false
    states.shipping.loadError.value = true
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(false)
    wrapper.getComponent({ name: 'BaseLoadError' }).vm.$emit('retry')
    expect(mocks.fetchShippingMethods).toHaveBeenCalledOnce()
    states.shipping.loadError.value = false
    await flushPromises()
    expect(wrapper.getComponent({ name: 'BaseEmptyState' }).attributes('title')).toBe(
      '還沒有貨運方式',
    )
    states.shipping.isSubmitting.value = true
    await flushPromises()
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(shippingDialog(wrapper).attributes('loading')).toBe('true')
  })

  it('新增貨運方式失敗保留表單，成功才關閉', async () => {
    setStates()
    const wrapper = mountView(shippingMethod)
    await switchToShippingTab(wrapper)
    await wrapper.get('button').trigger('click')
    expect(shippingDialog(wrapper).attributes('modelvalue')).toBe('true')
    expect(shippingDialog(wrapper).vm.$attrs['edit-data']).toBeNull()
    mocks.createShippingMethod.mockResolvedValueOnce(false)
    shippingDialog(wrapper).vm.$emit('submit', shippingValue)
    await flushPromises()
    expect(mocks.createShippingMethod).toHaveBeenCalledWith(shippingValue)
    expect(shippingDialog(wrapper).attributes('modelvalue')).toBe('true')
    shippingDialog(wrapper).vm.$emit('submit', shippingValue)
    await flushPromises()
    expect(shippingDialog(wrapper).attributes('modelvalue')).toBe('false')
  })

  it('編輯貨運方式帶入該列，PATCH 清除免運門檻、切換啟用、刪除與重開新增', async () => {
    setStates()
    const wrapper = mountView(shippingMethod)
    await switchToShippingTab(wrapper)
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(shippingDialog(wrapper).vm.$attrs['edit-data']).toEqual({
      name: shippingMethod.name,
      kind: 'home_delivery',
      store_brand: null,
      fee: 150,
      free_shipping_threshold: 1200,
      sort_order: 2,
      is_active: true,
    })
    mocks.updateShippingMethod.mockResolvedValueOnce(false)
    shippingDialog(wrapper).vm.$emit('submit', shippingValue)
    await flushPromises()
    expect(shippingDialog(wrapper).attributes('modelvalue')).toBe('true')
    shippingDialog(wrapper).vm.$emit('submit', shippingValue)
    await flushPromises()
    expect(mocks.updateShippingMethod).toHaveBeenCalledWith(8, shippingValue)
    expect(shippingDialog(wrapper).attributes('modelvalue')).toBe('false')
    const toggle = wrapper.getComponent({ name: 'ElSwitch' })
    expect(toggle.attributes('aria-label')).toBe('切換貨運方式 冷凍宅配 的啟用狀態')
    toggle.vm.$emit('change', false)
    await flushPromises()
    expect(mocks.updateShippingMethod).toHaveBeenLastCalledWith(8, { is_active: false })
    await wrapper.findAll('button')[2]!.trigger('click')
    expect(mocks.deleteShippingMethod).toHaveBeenCalledWith(shippingMethod)
    await wrapper.get('button').trigger('click')
    expect(shippingDialog(wrapper).vm.$attrs['edit-data']).toBeNull()
  })
})
