import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createOrderListItem } from '@/features/shop/test/fixtures'
import type { UseAdminShopOrdersReturn } from '../composables/useAdminShopOrders'
import { ElButtonStub, ElInputStub, createTableColumnStub } from '../test/componentStubs'
import AdminShopOrdersView from './AdminShopOrdersView.vue'

const mocks = vi.hoisted(() => ({ state: vi.fn<() => UseAdminShopOrdersReturn>() }))
vi.mock('../composables/useAdminShopOrders', () => ({ useAdminShopOrders: mocks.state }))
const row = { ...createOrderListItem(), user_id: 7 }
const TableStub = defineComponent({
  name: 'ElTable',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

function createState(): UseAdminShopOrdersReturn {
  const state: UseAdminShopOrdersReturn = {
    orders: ref([row]),
    total: ref(1),
    queryParams: reactive({ page: 1, per_page: 20 }),
    isLoading: ref(false),
    loadError: ref(false),
    orderNumberSearch: ref(''),
    updateOrderNumberSearch: vi.fn(),
    handleSearch: vi.fn(),
    fetchData: vi.fn(),
    changePage: vi.fn(),
    detail: ref(null),
    isDetailVisible: ref(false),
    isLoadingDetail: ref(false),
    detailLoadError: ref(false),
    notice: ref(''),
    isSubmitting: ref(false),
    isShipFormVisible: ref(false),
    openDetail: vi.fn(),
    closeDetail: vi.fn(),
    reloadDetail: vi.fn(),
    openShipForm: vi.fn(),
    shipOrder: vi.fn(),
    completeOrder: vi.fn(),
  }
  mocks.state.mockReturnValue(state)
  return state
}
function mountView(): ReturnType<typeof mount> {
  return mount(AdminShopOrdersView, {
    global: {
      stubs: {
        BasePageHeader: true,
        BaseLoading: true,
        BaseLoadError: true,
        BaseEmptyState: true,
        BasePagination: true,
        ElSelect: true,
        ElOption: true,
        ElInput: ElInputStub,
        ElButton: ElButtonStub,
        ElTable: TableStub,
        ElTableColumn: createTableColumnStub(row),
        AdminShopOrderTags: true,
        AdminShopOrderDetailDialog: true,
        AdminShopOrderShipDialog: true,
      },
    },
  })
}
enableAutoUnmount(afterEach)

describe('AdminShopOrdersView', (): void => {
  beforeEach((): void => {
    vi.clearAllMocks()
  })

  it('表格呈現訂單編號、台北時間、件數、NT$ 總額及狀態，保留手機表格捲動與鍵盤明細入口', async (): Promise<void> => {
    const state = createState()
    const wrapper = mountView()
    expect(wrapper.text()).toContain(row.order_number)
    expect(wrapper.text()).toContain('2026-11-12 10:00')
    expect(wrapper.text()).toContain('2026-11-13 10:00')
    expect(wrapper.text()).toContain('棒球帽（共 1 件）')
    expect(wrapper.text()).toContain('NT$ 1,450')
    expect(wrapper.getComponent(TableStub).attributes('style')).toBe('width: 100%;')
    expect(
      wrapper
        .findAllComponents({ name: 'ElTableColumn' })
        .some((column) => column.attributes('prop') === 'user_id'),
    ).toBe(true)
    await wrapper.get(`button[aria-label="查看訂單 ${row.order_number}"]`).trigger('click')
    expect(state.openDetail).toHaveBeenCalledWith(row)
    wrapper.getComponent(TableStub).vm.$emit('row-click', row)
    expect(state.openDetail).toHaveBeenCalledTimes(2)
  })

  it('篩選 change、Enter 提交、分頁與重試都交給 composable', async (): Promise<void> => {
    const state = createState()
    const wrapper = mountView()
    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    selects[0]!.vm.$emit('update:modelValue', 'paid')
    selects[0]!.vm.$emit('change', 'paid')
    selects[1]!.vm.$emit('update:modelValue', 'shipped')
    selects[1]!.vm.$emit('change', 'shipped')
    await wrapper.get('input').setValue('ab12')
    expect(state.updateOrderNumberSearch).toHaveBeenCalledWith('ab12')
    expect(wrapper.get('input').attributes('maxlength')).toBe('32')
    await wrapper.get('form').trigger('submit')
    expect(state.handleSearch).toHaveBeenCalledTimes(3)
    expect(state.queryParams).toMatchObject({ status: 'paid', fulfilment_status: 'shipped' })
    wrapper.getComponent({ name: 'BasePagination' }).vm.$emit('change', 2)
    expect(state.changePage).toHaveBeenCalledWith(2)
    state.loadError.value = true
    await flushPromises()
    wrapper.getComponent({ name: 'BaseLoadError' }).vm.$emit('retry')
    expect(state.fetchData).toHaveBeenCalledOnce()
  })

  it('載入、錯誤與空清單互斥；空清單不顯示分頁', async (): Promise<void> => {
    const state = createState()
    state.orders.value = []
    state.total.value = 0
    state.isLoading.value = true
    const wrapper = mountView()
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(false)
    state.isLoading.value = false
    state.loadError.value = true
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseLoadError' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(false)
    state.loadError.value = false
    await flushPromises()
    expect(wrapper.getComponent({ name: 'BaseEmptyState' }).attributes('title')).toBe(
      '沒有符合條件的訂單',
    )
    expect(wrapper.findComponent({ name: 'BasePagination' }).exists()).toBe(false)
  })

  it('明細與出貨表單的狀態、重試和操作完整接到 composable', (): void => {
    const state = createState()
    state.notice.value = '訂單狀態已變更'
    const wrapper = mountView()
    const dialog = wrapper.getComponent({ name: 'AdminShopOrderDetailDialog' })
    expect(dialog.attributes('notice')).toBe('訂單狀態已變更')
    dialog.vm.$emit('retry')
    dialog.vm.$emit('ship')
    dialog.vm.$emit('complete')
    dialog.vm.$emit('close')
    expect(state.reloadDetail).toHaveBeenCalledOnce()
    expect(state.openShipForm).toHaveBeenCalledOnce()
    expect(state.completeOrder).toHaveBeenCalledOnce()
    expect(state.closeDetail).toHaveBeenCalledOnce()
    const ship = wrapper.getComponent({ name: 'AdminShopOrderShipDialog' })
    ship.vm.$emit('update:modelValue', true)
    ship.vm.$emit('submit', 'TW123')
    expect(state.isShipFormVisible.value).toBe(true)
    expect(state.shipOrder).toHaveBeenCalledWith('TW123')
  })
})
