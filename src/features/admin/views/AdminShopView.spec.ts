import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseAdminShopCategoryReturn } from '../composables/useAdminShopCategory'
import { createTableColumnStub, ElButtonStub, SlotStub } from '../test/componentStubs'
import type { AdminProductCategory, ProductCategoryFormValue } from '../types'
import AdminShopView from './AdminShopView.vue'

const mocks = vi.hoisted(() => ({
  createState: vi.fn<() => UseAdminShopCategoryReturn>(),
  fetchCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
}))
vi.mock('../composables/useAdminShopCategory', () => ({
  useAdminShopCategory: mocks.createState,
}))

const category: AdminProductCategory = { id: 2, name: '冷凍食品', sort_order: 2, is_active: false }
const value: ProductCategoryFormValue = { name: '五金材料', sort_order: 3, is_active: true }

function setState(): UseAdminShopCategoryReturn {
  const state: UseAdminShopCategoryReturn = {
    isLoading: ref(false),
    isSubmitting: ref(false),
    categories: ref([category]),
    fetchCategories: mocks.fetchCategories,
    createCategory: mocks.createCategory,
    updateCategory: mocks.updateCategory,
    deleteCategory: mocks.deleteCategory,
  }
  mocks.createState.mockReturnValue(state)
  return state
}

function mountView(): ReturnType<typeof mount> {
  return mount(AdminShopView, {
    global: {
      stubs: {
        BasePageHeader: true,
        BaseLoading: true,
        BaseEmptyState: true,
        AdminShopCategoryFormDialog: true,
        ElButton: ElButtonStub,
        ElSwitch: true,
        ElTable: SlotStub,
        ElTableColumn: createTableColumnStub(category),
      },
    },
  })
}

function dialog(wrapper: ReturnType<typeof mount>): Omit<VueWrapper, 'exists'> {
  return wrapper.getComponent({ name: 'AdminShopCategoryFormDialog' })
}

enableAutoUnmount(afterEach)

describe('AdminShopView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createCategory.mockResolvedValue(true)
    mocks.updateCategory.mockResolvedValue(true)
  })

  it('掛載讀取分類，載入與寫入共用遮罩；只在載入完成後顯示空狀態', async () => {
    const state = setState()
    state.categories.value = []
    state.isLoading.value = true
    const wrapper = mountView()
    expect(mocks.fetchCategories).toHaveBeenCalledOnce()
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(false)

    state.isLoading.value = false
    await flushPromises()
    expect(wrapper.getComponent({ name: 'BaseEmptyState' }).attributes('title')).toBe(
      '還沒有商品分類',
    )
    state.isSubmitting.value = true
    await flushPromises()
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(dialog(wrapper).attributes('loading')).toBe('true')
  })

  it('新增分類失敗保留對話框供重試，成功才關閉', async () => {
    setState()
    const wrapper = mountView()
    await wrapper.get('button').trigger('click')
    expect(dialog(wrapper).attributes('modelvalue')).toBe('true')
    expect(dialog(wrapper).attributes('edit-data')).toBeUndefined()
    mocks.createCategory.mockResolvedValueOnce(false)
    dialog(wrapper).vm.$emit('submit', value)
    await flushPromises()
    expect(mocks.createCategory).toHaveBeenCalledWith(value)
    expect(dialog(wrapper).attributes('modelvalue')).toBe('true')
    dialog(wrapper).vm.$emit('submit', value)
    await flushPromises()
    expect(dialog(wrapper).attributes('modelvalue')).toBe('false')
  })

  it('編輯帶入該列資料並更新；切換啟用與刪除保留正確目標，重開新增清除編輯資料', async () => {
    setState()
    const wrapper = mountView()
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(dialog(wrapper).vm.$attrs['edit-data']).toEqual({
      name: category.name,
      sort_order: 2,
      is_active: false,
    })
    dialog(wrapper).vm.$emit('submit', value)
    await flushPromises()
    expect(mocks.updateCategory).toHaveBeenCalledWith(2, value)
    wrapper.getComponent({ name: 'ElSwitch' }).vm.$emit('change', true)
    await flushPromises()
    expect(mocks.updateCategory).toHaveBeenLastCalledWith(2, { is_active: true })
    await wrapper.findAll('button')[2]!.trigger('click')
    expect(mocks.deleteCategory).toHaveBeenCalledWith(category)
    await wrapper.get('button').trigger('click')
    expect(dialog(wrapper).vm.$attrs['edit-data']).toBeNull()
  })
})
