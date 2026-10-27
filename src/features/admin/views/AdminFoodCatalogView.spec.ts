import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseAdminFoodCatalogReturn } from '../composables/useAdminFoodCatalog'
import { createTableColumnStub, ElButtonStub, SlotStub } from '../test/componentStubs'
import type { AdminFoodCategory, AdminFoodVendor, FoodMetaFormValue } from '../types'
import AdminFoodCatalogView from './AdminFoodCatalogView.vue'

const mocks = vi.hoisted(() => ({
  createState: vi.fn<() => UseAdminFoodCatalogReturn>(),
  fetchAll: vi.fn(),
  createVendor: vi.fn(),
  updateVendor: vi.fn(),
  deleteVendor: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
}))
vi.mock('../composables/useAdminFoodCatalog', () => ({
  useAdminFoodCatalog: mocks.createState,
}))

const vendor: AdminFoodVendor = {
  id: 1,
  code: 'family_mart',
  name: '全家',
  channel: 'convenience_store',
  channel_label: '超商',
  sort_order: 1,
  is_active: true,
}
const category: AdminFoodCategory = {
  id: 2,
  code: 'rice_roll',
  name: '飯糰',
  sort_order: 2,
  is_active: false,
}
const value: FoodMetaFormValue = {
  code: 'new_code',
  name: '新名稱',
  channel: 'convenience_store',
  sort_order: 3,
  is_active: true,
}

function setState(): UseAdminFoodCatalogReturn {
  const state: UseAdminFoodCatalogReturn = {
    isLoading: ref(false),
    isSubmitting: ref(false),
    vendors: ref([vendor]),
    categories: ref([category]),
    channelOptions: ref([{ value: 'convenience_store', label: '超商' }]),
    fetchAll: mocks.fetchAll,
    createVendor: mocks.createVendor,
    updateVendor: mocks.updateVendor,
    deleteVendor: mocks.deleteVendor,
    createCategory: mocks.createCategory,
    updateCategory: mocks.updateCategory,
    deleteCategory: mocks.deleteCategory,
  }
  mocks.createState.mockReturnValue(state)
  return state
}

function mountView(row: AdminFoodVendor | AdminFoodCategory = vendor): ReturnType<typeof mount> {
  return mount(AdminFoodCatalogView, {
    global: {
      stubs: {
        BasePageHeader: true,
        BaseLoading: true,
        BaseEmptyState: true,
        AdminFoodMetaFormDialog: true,
        ElRadioGroup: true,
        ElRadioButton: true,
        ElButton: ElButtonStub,
        ElSwitch: true,
        ElTable: SlotStub,
        ElTableColumn: createTableColumnStub(row),
      },
    },
  })
}

function dialog(wrapper: ReturnType<typeof mount>): Omit<VueWrapper, 'exists'> {
  return wrapper.getComponent({ name: 'AdminFoodMetaFormDialog' })
}

enableAutoUnmount(afterEach)

describe('AdminFoodCatalogView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.createVendor.mockResolvedValue(true)
    mocks.updateVendor.mockResolvedValue(true)
    mocks.createCategory.mockResolvedValue(true)
    mocks.updateCategory.mockResolvedValue(true)
  })

  it('掛載讀取資料，載入與寫入共用遮罩；只在載入完成後顯示各分頁空狀態', async () => {
    const state = setState()
    state.vendors.value = []
    state.categories.value = []
    state.isLoading.value = true
    const wrapper = mountView()
    expect(mocks.fetchAll).toHaveBeenCalledOnce()
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(false)

    state.isLoading.value = false
    await flushPromises()
    expect(wrapper.getComponent({ name: 'BaseEmptyState' }).attributes('title')).toBe('還沒有廠商')
    wrapper.getComponent({ name: 'ElRadioGroup' }).vm.$emit('update:modelValue', 'category')
    state.isSubmitting.value = true
    await flushPromises()
    expect(wrapper.getComponent({ name: 'BaseEmptyState' }).attributes('title')).toBe('還沒有分類')
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(dialog(wrapper).attributes('loading')).toBe('true')
  })

  it('新增廠商帶入通路選項，失敗保留對話框供重試，成功才關閉', async () => {
    const state = setState()
    const wrapper = mountView()
    await wrapper.get('button').trigger('click')
    expect(dialog(wrapper).attributes('modelvalue')).toBe('true')
    expect(dialog(wrapper).attributes('kind')).toBe('vendor')
    expect(dialog(wrapper).attributes('edit-data')).toBeUndefined()
    // 使用 component props 觀察陣列，避免依賴 HTML attribute 的字串化。
    expect(dialog(wrapper).vm.$attrs['channel-options']).toEqual(state.channelOptions.value)
    mocks.createVendor.mockResolvedValueOnce(false)
    dialog(wrapper).vm.$emit('submit', reactive({ ...value }))
    await flushPromises()
    expect(mocks.createVendor).toHaveBeenCalledWith(value)
    expect(dialog(wrapper).attributes('modelvalue')).toBe('true')
    dialog(wrapper).vm.$emit('submit', value)
    await flushPromises()
    expect(dialog(wrapper).attributes('modelvalue')).toBe('false')
  })

  it('編輯廠商不送不可修改的 code，關閉後新增會清除編輯資料；刪除交由 composable 確認', async () => {
    setState()
    const wrapper = mountView()
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(dialog(wrapper).vm.$attrs['edit-data']).toEqual({
      code: vendor.code,
      name: vendor.name,
      channel: vendor.channel,
      sort_order: vendor.sort_order,
      is_active: true,
    })
    dialog(wrapper).vm.$emit('submit', value)
    await flushPromises()
    expect(mocks.updateVendor).toHaveBeenCalledWith(1, {
      name: value.name,
      channel: value.channel,
      sort_order: 3,
      is_active: true,
    })
    await wrapper.findAll('button')[2]!.trigger('click')
    expect(mocks.deleteVendor).toHaveBeenCalledWith(vendor)
    wrapper.getComponent({ name: 'ElSwitch' }).vm.$emit('change', false)
    await flushPromises()
    expect(mocks.updateVendor).toHaveBeenLastCalledWith(1, { is_active: false })
    dialog(wrapper).vm.$emit('update:modelValue', false)
    await wrapper.get('button').trigger('click')
    expect(dialog(wrapper).vm.$attrs['edit-data']).toBeNull()
  })

  it('分類新增與編輯排除 channel、編輯排除 code；切換啟用與刪除保留正確目標', async () => {
    setState()
    const wrapper = mountView(category)
    wrapper.getComponent({ name: 'ElRadioGroup' }).vm.$emit('update:modelValue', 'category')
    await flushPromises()
    expect(wrapper.get('button').text()).toBe('新增分類')
    await wrapper.get('button').trigger('click')
    dialog(wrapper).vm.$emit('submit', value)
    await flushPromises()
    expect(mocks.createCategory).toHaveBeenCalledWith({
      code: value.code,
      name: value.name,
      sort_order: 3,
      is_active: true,
    })
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(dialog(wrapper).vm.$attrs['edit-data']).toEqual({
      code: category.code,
      name: category.name,
      channel: '',
      sort_order: 2,
      is_active: false,
    })
    dialog(wrapper).vm.$emit('submit', value)
    await flushPromises()
    expect(mocks.updateCategory).toHaveBeenCalledWith(2, {
      name: value.name,
      sort_order: 3,
      is_active: true,
    })
    wrapper.getComponent({ name: 'ElSwitch' }).vm.$emit('change', true)
    await flushPromises()
    expect(mocks.updateCategory).toHaveBeenLastCalledWith(2, { is_active: true })
    await wrapper.findAll('button')[2]!.trigger('click')
    expect(mocks.deleteCategory).toHaveBeenCalledWith(category)
  })
})
