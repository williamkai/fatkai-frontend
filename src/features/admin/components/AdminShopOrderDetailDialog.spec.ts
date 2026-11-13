import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createOrder } from '@/features/shop/test/fixtures'
import type { AdminShopOrderDetail } from '../types'
import { ElButtonStub } from '../test/componentStubs'
import AdminShopOrderDetailDialog from './AdminShopOrderDetailDialog.vue'

const DialogStub = defineComponent({
  name: 'ElDialog',
  props: { modelValue: Boolean },
  setup(props, { slots }) {
    return () => (props.modelValue ? h('div', [slots.default?.(), slots.footer?.()]) : null)
  },
})
const order: AdminShopOrderDetail = { ...createOrder(), user_id: 77, payments: [] }
function mountDialog(detail: AdminShopOrderDetail = order): ReturnType<typeof mount> {
  return mount(AdminShopOrderDetailDialog, {
    props: {
      modelValue: true,
      detail,
      loading: false,
      loadError: false,
      submitting: false,
      notice: '',
    },
    global: {
      stubs: {
        ElDialog: DialogStub,
        ElButton: ElButtonStub,
        ElTag: { template: '<span><slot /></span>' },
        BaseLoading: true,
        BaseLoadError: true,
      },
    },
  })
}

describe('AdminShopOrderDetailDialog', (): void => {
  it('付款紀錄保留順序、顯示各狀態、金額、台北付款時間與退款數量', (): void => {
    const wrapper = mountDialog({
      ...order,
      payments: (['pending', 'succeeded', 'failed', 'superseded'] as const).map(
        (status, index) => ({
          merchant_trade_no: `TRADE${index}`,
          provider_trade_no: index === 1 ? 'ECPAY123' : null,
          amount: 1450,
          status,
          needs_refund: index === 1 || index === 2,
          paid_at: index === 1 ? '2026-11-12T02:00:00Z' : null,
          created_at: '2026-11-12T02:00:00Z',
        }),
      ),
    })
    const section = wrapper.get('[aria-label="付款紀錄"]')
    expect(section.get('[role="alert"]').text()).toBe('此訂單有 2 筆需人工退款的付款')
    const rows = section.findAll('tbody tr')
    expect(rows.map((row) => row.findAll('td')[0]!.text())).toEqual([
      'TRADE0',
      'TRADE1',
      'TRADE2',
      'TRADE3',
    ])
    for (const [index, status] of ['待付款', '成功', '失敗', '已取代'].entries())
      expect(rows[index]!.findAll('td')[3]!.text()).toContain(status)
    expect(rows[1]!.text()).toContain('ECPAY123')
    expect(rows[1]!.text()).toContain('NT$ 1,450')
    expect(rows[1]!.text()).toContain('2026-11-12 10:00')
    expect(rows[0]!.findAll('td')[1]!.text()).toBe('—')
    expect(rows[0]!.findAll('td')[4]!.text()).toBe('—')
    expect(section.findAll('[type="danger"]')).toHaveLength(2)
    expect(section.find('button').exists()).toBe(false)
  })

  it('付款紀錄為空顯示空狀態，不顯示退款警示', (): void => {
    const section = mountDialog().get('[aria-label="付款紀錄"]')
    expect(section.text()).toContain('尚無付款紀錄')
    expect(section.find('table').exists()).toBe(false)
    expect(section.find('[role="alert"]').exists()).toBe(false)
  })
  it('顯示顧客明細全部資訊與 user_id、台北時間，買家備註只呈現純文字', (): void => {
    const wrapper = mountDialog({ ...order, buyer_note: '<img src=x onerror=alert(1)>\n請電聯' })
    const text = wrapper.text()
    for (const value of [
      '使用者 ID：77',
      order.order_number,
      '2026-11-12 10:00',
      '2026-11-13 10:00',
      '棒球帽／藍色',
      'NT$ 1,390 × 1',
      'NT$ 1,450',
      'NT$ 60',
      '王小明',
      '0912345678',
      '台北市中正區測試路 1 號',
      '等待付款，尚無法出貨',
      '<img src=x onerror=alert(1)>',
    ])
      expect(text).toContain(value)
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['關閉'])
  })

  it('超商收件呈現品牌、店名、地址、門市代碼與物流資訊', (): void => {
    const wrapper = mountDialog({
      ...order,
      status: 'paid',
      fulfilment_status: 'shipped',
      shipping_kind: 'store_pickup',
      shipping_method_name: '超商取貨',
      store_brand: 'family_mart',
      store_id: '012345',
      store_name: '測試門市',
      store_address: '台北市測試街 9 號',
      tracking_number: 'TW123',
      shipped_at: '2026-11-12T04:00:00Z',
    })
    for (const value of [
      '全家',
      '測試門市',
      '台北市測試街 9 號',
      '門市代碼：012345',
      '物流追蹤號碼：TW123',
      '出貨時間：2026-11-12 12:00',
    ])
      expect(wrapper.text()).toContain(value)
    expect(wrapper.text()).not.toContain('付款期限')
    expect(wrapper.text()).not.toContain('台北市中正區測試路 1 號')
  })

  it.each([
    ['paid', 'unfulfilled', '出貨'],
    ['paid', 'shipped', '完成訂單'],
    ['paid', 'completed', ''],
    ['cancelled', 'unfulfilled', ''],
    ['expired', 'unfulfilled', ''],
  ] as const)(
    '%s／%s 只提供正確的狀態操作',
    async (status, fulfilment_status, action): Promise<void> => {
      const wrapper = mountDialog({ ...order, status, fulfilment_status })
      expect(wrapper.findAll('button').map((button) => button.text())).toEqual(
        action ? ['關閉', action] : ['關閉'],
      )
      if (action) {
        await wrapper.findAll('button')[1]!.trigger('click')
        expect(wrapper.emitted(action === '出貨' ? 'ship' : 'complete')).toEqual([[]])
      }
      await wrapper.get('button').trigger('click')
      expect(wrapper.emitted('close')).toEqual([[]])
    },
  )

  it('載入與錯誤狀態隱藏舊明細與操作；提供重試與狀態變更訊息', async (): Promise<void> => {
    const wrapper = mountDialog({ ...order, status: 'paid' })
    await wrapper.setProps({ loading: true })
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
    expect(wrapper.text()).not.toContain(order.order_number)
    expect(wrapper.findAll('button')).toHaveLength(1)
    await wrapper.setProps({ loading: false, loadError: true, notice: '訂單狀態已變更' })
    expect(wrapper.get('[role="alert"]').text()).toContain('訂單狀態已變更')
    wrapper.getComponent({ name: 'BaseLoadError' }).vm.$emit('retry')
    expect(wrapper.emitted('retry')).toEqual([[]])
    expect(wrapper.findAll('button')).toHaveLength(1)
  })

  it('提交期間停用按鈕與關閉遮罩；對話框關閉事件向上傳遞', async (): Promise<void> => {
    const wrapper = mountDialog({ ...order, status: 'paid', fulfilment_status: 'shipped' })
    await wrapper.setProps({ submitting: true })
    expect(
      wrapper.findAll('button').every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
    const dialog = wrapper.getComponent(DialogStub)
    expect(dialog.attributes('close-on-click-modal')).toBe('false')
    expect(dialog.attributes('show-close')).toBe('false')
    await wrapper.setProps({ submitting: false })
    dialog.vm.$emit('update:modelValue', false)
    expect(wrapper.emitted('close')).toEqual([[]])
  })
})
