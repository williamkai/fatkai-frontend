import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, inject, provide, type ComputedRef, type PropType } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { resolveApiUrl } from '@/core/utils/url'
import { mealSession, mealSessionItem } from '../test/mealSessionFixtures'
import type { MealSessionItemRead } from '../types'
import AdminMealSessionItemsView from './AdminMealSessionItemsView.vue'

const mocks = vi.hoisted(() => ({
  getById: vi.fn(),
  list: vi.fn(),
  add: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  publish: vi.fn(),
  close: vi.fn(),
  cancel: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  replace: vi.fn(),
}))
vi.mock('../api', () => ({ adminMealSessionAPI: mocks, adminMealSessionItemAPI: mocks }))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: { id: '18' } }),
  useRouter: () => ({ replace: mocks.replace }),
}))

const TableStub = defineComponent({
  props: { data: { type: Array as PropType<MealSessionItemRead[]>, required: true } },
  setup(props, { slots }) {
    provide(
      'items',
      computed(() => props.data),
    )
    return () => h('div', slots.default?.())
  },
})
const ColumnStub = defineComponent({
  props: { label: String },
  setup(props, { slots }) {
    const items = inject<ComputedRef<MealSessionItemRead[]>>(
      'items',
      computed(() => []),
    )
    return () =>
      h(
        'section',
        { 'data-column': props.label },
        items.value.map((row) => h('div', { 'data-row': row.id }, slots.default?.({ row }))),
      )
  },
})
function mountView(): ReturnType<typeof mount> {
  return mount(AdminMealSessionItemsView, {
    global: {
      stubs: {
        RouterLink: { props: ['to'], template: '<a><slot /></a>' },
        BasePageHeader: true,
        BaseLoading: true,
        BaseEmptyState: true,
        BaseLoadError: true,
        AdminMealSessionAddItemDialog: true,
        ElTable: TableStub,
        ElTableColumn: ColumnStub,
        ElButton: {
          props: ['disabled'],
          template: '<button :disabled="disabled"><slot /></button>',
        },
        ElTooltip: {
          props: ['content', 'disabled'],
          template: '<div :data-tooltip="content" :data-disabled="disabled"><slot /></div>',
        },
        ElTag: { template: '<span><slot /></span>' },
        ElImage: { props: ['src', 'alt'], template: '<img :src="src" :alt="alt" />' },
        ElInputNumber: {
          name: 'ElInputNumber',
          props: ['modelValue', 'min', 'max', 'step', 'precision', 'disabled'],
          emits: ['update:modelValue', 'change', 'blur'],
          template:
            '<input type="number" :value="modelValue" :min="min" :disabled="disabled" @input="$emit(\'update:modelValue\', Number($event.target.value))" @change="$emit(\'change\', Number($event.target.value))" @blur="$emit(\'blur\')" />',
        },
        ElSwitch: {
          props: ['modelValue', 'disabled'],
          emits: ['change'],
          template:
            '<button role="switch" :disabled="disabled" :aria-checked="modelValue" @click="$emit(\'change\', !modelValue)">開關</button>',
        },
      },
    },
  })
}
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-02T02:00:00Z'))
  mocks.getById.mockResolvedValue({ result: true, data: { ...mealSession } })
  mocks.list.mockResolvedValue({ result: true, data: [{ ...mealSessionItem }] })
  mocks.confirm.mockResolvedValue('confirm')
})
afterEach(() => vi.restoreAllMocks())

describe('AdminMealSessionItemsView', () => {
  it('顯示餐次日期星期、餐別、台北截止與取餐時間；空餐次可開加入對話框（J1）', async () => {
    mocks.list.mockResolvedValueOnce({ result: true, data: [] })
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('2026-11-03（週二） 午餐')
    expect(wrapper.text()).toContain('2026-11-03 10:30')
    expect(wrapper.text()).toContain('11:30～13:30')
    expect(wrapper.get('a').text()).toBe('← 返回訂購餐次')
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(true)
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '加入菜色')!
      .trigger('click')
    expect(
      wrapper.getComponent({ name: 'AdminMealSessionAddItemDialog' }).props('modelValue'),
    ).toBe(true)
  })

  it('加入後呈現縮圖、名稱、價格、份數、已售、開放狀態（J2）', async () => {
    mocks.list.mockResolvedValueOnce({ result: true, data: [] })
    const wrapper = mountView()
    await flushPromises()
    const item = {
      ...mealSessionItem,
      menu_item: { ...mealSessionItem.menu_item, image_url: '/menu.png' },
    }
    mocks.add.mockResolvedValueOnce({ result: true, data: item })
    wrapper.getComponent({ name: 'AdminMealSessionAddItemDialog' }).vm.$emit('submit', 7, 30)
    await flushPromises()
    expect(wrapper.get('img').attributes('src')).toBe(resolveApiUrl('/menu.png'))
    expect(wrapper.get('[data-column="名稱"]').text()).toBe('香煎雞腿')
    expect(wrapper.get('[data-column="價格"]').text()).toBe('120 元')
    expect(wrapper.getComponent({ name: 'ElInputNumber' }).props('modelValue')).toBe(30)
    expect(wrapper.get('[data-column="已售／保留"]').text()).toBe('已售 0／保留 0 份')
    expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe('true')
    expect(mocks.success).toHaveBeenCalledTimes(1)
  })

  it('份數在輸入框提交值時送出（失焦、Enter、＋／－）；未變更不送請求（J6）', async () => {
    const wrapper = mountView()
    await flushPromises()
    const input = wrapper.get('input[type="number"]')
    await input.trigger('change')
    await input.trigger('blur')
    expect(mocks.update).not.toHaveBeenCalled()
    // 打字後失焦或按 Enter：瀏覽器先發原生 change，之後的 blur／Enter 不可再送一次。
    mocks.update.mockResolvedValueOnce({ result: true, data: { ...mealSessionItem, capacity: 40 } })
    await input.setValue(40)
    await input.trigger('blur')
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith(18, 31, { capacity: 40 })
    // ＋／－ 按鈕：輸入框沒有取得焦點，el-input-number 只發 update:modelValue 與 change。
    mocks.update.mockResolvedValueOnce({ result: true, data: { ...mealSessionItem, capacity: 41 } })
    const inputNumber = wrapper.getComponent({ name: 'ElInputNumber' })
    inputNumber.vm.$emit('update:modelValue', 41)
    inputNumber.vm.$emit('change', 41, 40)
    await flushPromises()
    expect(mocks.update).toHaveBeenCalledTimes(2)
    expect(mocks.update).toHaveBeenLastCalledWith(18, 31, { capacity: 41 })
    expect(inputNumber.props('modelValue')).toBe(41)
    expect(mocks.success).toHaveBeenCalledTimes(2)
  })

  it('停止新增顯示標籤，恢復後可發布為接單中（J7、J9、J11）', async () => {
    mocks.list.mockResolvedValueOnce({
      result: true,
      data: [{ ...mealSessionItem, is_open_for_new: false }],
    })
    const wrapper = mountView()
    await flushPromises()
    const publish = wrapper.findAll('button').find((button) => button.text() === '發布')!
    expect(publish.attributes('disabled')).toBeDefined()
    expect(
      wrapper
        .get('[data-tooltip="至少要有一道開放新增的菜色才能發布"]')
        .attributes('data-disabled'),
    ).toBe('false')
    expect(wrapper.get('[data-column="開放新增"]').text()).toContain('停止新增')
    mocks.update.mockResolvedValueOnce({ result: true, data: mealSessionItem })
    await wrapper.get('[role="switch"]').trigger('click')
    await flushPromises()
    expect(publish.attributes('disabled')).toBeUndefined()
    mocks.publish.mockResolvedValueOnce({
      result: true,
      data: { ...mealSession, status: 'published', is_accepting_orders: true },
    })
    await publish.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('接單中')
  })

  it.each(['draft', 'closed'] as const)('%s 無菜色禁止發布，截止提示優先（J9）', async (status) => {
    mocks.list.mockResolvedValueOnce({ result: true, data: [] })
    mocks.getById.mockResolvedValueOnce({
      result: true,
      data: { ...mealSession, status, order_cutoff_at: '2026-11-01T02:00:00Z' },
    })
    const wrapper = mountView()
    await flushPromises()
    expect(
      wrapper.get('[data-tooltip="請先延後收單截止"] button').attributes('disabled'),
    ).toBeDefined()
  })

  it('已取消整頁唯讀，停用與已刪除菜色仍呈現（J13、J14）', async () => {
    mocks.getById.mockResolvedValueOnce({
      result: true,
      data: { ...mealSession, status: 'cancelled' },
    })
    mocks.list.mockResolvedValueOnce({
      result: true,
      data: [
        {
          ...mealSessionItem,
          is_open_for_new: false,
          menu_item: { ...mealSessionItem.menu_item, is_active: false, is_deleted: true },
        },
      ],
    })
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.text()).toContain('已取消')
    expect(wrapper.get('[data-column="名稱"]').text()).toContain('已停用')
    expect(wrapper.get('[data-column="名稱"]').text()).toContain('已刪除')
    expect(wrapper.get('[data-column="份數"]').text()).toBe('30')
    expect(wrapper.get('[data-column="開放新增"]').text()).toBe('停止新增')
    expect(wrapper.findAll('button')).toHaveLength(0)
    expect(wrapper.find('input').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'AdminMealSessionAddItemDialog' }).exists()).toBe(false)
  })

  it('50 道菜停用加入並提供上限提示（J16）', async () => {
    mocks.list.mockResolvedValueOnce({
      result: true,
      data: Array.from({ length: 50 }, (_, id) => ({ ...mealSessionItem, id })),
    })
    const wrapper = mountView()
    await flushPromises()
    const tooltip = wrapper.get('[data-tooltip="每個訂購餐次最多 50 道菜色"]')
    expect(tooltip.attributes('data-disabled')).toBe('false')
    expect(tooltip.get('button').attributes('disabled')).toBeDefined()
  })

  it('已售份數限制下限，已售不可移除；未售移除前確認（J8）', async () => {
    const sold = { ...mealSessionItem, sold_qty: 2, reserved_qty: 3 }
    mocks.list.mockResolvedValueOnce({ result: true, data: [sold, { ...mealSessionItem, id: 32 }] })
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.findAllComponents({ name: 'ElInputNumber' })[0]!.props()).toMatchObject({
      min: 5,
      max: 9999,
      precision: 0,
      step: 1,
    })
    expect(wrapper.get('[data-column="已售／保留"] [data-row="31"]').text()).toBe(
      '已售 2／保留 3 份',
    )
    expect(wrapper.get('[data-column="操作"] [data-row="31"]').text()).toBe(
      '已有人購買或保留，請改為停止新增',
    )
    expect(wrapper.get('[data-column="操作"] [data-row="31"]').find('button').exists()).toBe(false)
    mocks.remove.mockResolvedValueOnce({ result: true, data: true })
    await wrapper.get('[data-column="操作"] [data-row="32"] button').trigger('click')
    await flushPromises()
    expect(mocks.confirm).toHaveBeenCalledTimes(1)
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(18, 32)
    expect(wrapper.find('[data-column="操作"] [data-row="32"]').exists()).toBe(false)
  })

  it('載入失敗呈現重試，不顯示空狀態', async () => {
    mocks.list.mockRejectedValueOnce(
      new AppError({ status: 500, code: 'UNKNOWN', message: '暫時無法讀取', handled: true }),
    )
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseLoadError' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(false)
    wrapper.getComponent({ name: 'BaseLoadError' }).vm.$emit('retry')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseLoadError' }).exists()).toBe(false)
  })
})
