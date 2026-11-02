import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, inject, provide, type ComputedRef, type PropType } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { mealSession, mealSessionForm, mealSessionPage } from '../test/mealSessionFixtures'
import type { MealSessionRead } from '../types'
import AdminMealSessionView from './AdminMealSessionView.vue'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  publish: vi.fn(),
  close: vi.fn(),
  cancel: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  push: vi.fn(),
}))
vi.mock('../api', () => ({ adminMealSessionAPI: mocks }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mocks.push }) }))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))

const TableStub = defineComponent({
  props: { data: { type: Array as PropType<MealSessionRead[]>, required: true } },
  setup(props, { slots }) {
    provide(
      'sessions',
      computed(() => props.data),
    )
    return () => h('div', slots.default?.())
  },
})
const ColumnStub = defineComponent({
  props: { label: String },
  setup(props, { slots }) {
    const items = inject<ComputedRef<MealSessionRead[]>>(
      'sessions',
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
const DialogStub = defineComponent({
  name: 'AdminMealSessionFormDialog',
  props: { modelValue: Boolean, loading: Boolean, editSession: Object },
  emits: ['submit', 'update:modelValue'],
  setup() {
    return () => h('div')
  },
})

function mountView(): ReturnType<typeof mount> {
  return mount(AdminMealSessionView, {
    global: {
      stubs: {
        AdminMealSessionFormDialog: DialogStub,
        AdminMealSessionToolbar: true,
        BasePageHeader: true,
        BasePagination: true,
        BaseLoading: true,
        BaseLoadError: true,
        BaseEmptyState: true,
        ElTable: TableStub,
        ElTableColumn: ColumnStub,
        ElButton: {
          props: ['disabled'],
          template: '<button :disabled="disabled"><slot /></button>',
        },
        ElTag: { template: '<span><slot /></span>' },
        ElTooltip: {
          props: ['content', 'disabled'],
          template: '<div :data-tooltip="content" :data-disabled="disabled"><slot /></div>',
        },
      },
    },
  })
}

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-02T02:00:00Z'))
  mocks.list.mockResolvedValue(mealSessionPage([{ ...mealSession }]))
  mocks.getById.mockResolvedValue({ result: true, data: mealSession })
  mocks.confirm.mockResolvedValue('confirm')
})
afterEach(() => vi.restoreAllMocks())

describe('AdminMealSessionView', () => {
  it('供餐日含星期，UTC 以台北時間顯示，並顯示分頁（H1、H3）', async () => {
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.get('[data-column="供餐日"]').text()).toBe('2026-11-03（週二）')
    expect(wrapper.get('[data-column="餐別"]').text()).toBe('午餐')
    expect(wrapper.get('[data-column="收單截止"]').text()).toBe('2026-11-03 10:30')
    expect(wrapper.get('[data-column="取餐區間"]').text()).toBe('11:30～13:30')
    expect(wrapper.findComponent({ name: 'BasePagination' }).exists()).toBe(true)
    expect(wrapper.get('[data-column="操作"]').text()).toBe('菜色編輯發布刪除')
  })

  it('無資料顯示空狀態；載入失敗提供重試', async () => {
    mocks.list.mockResolvedValueOnce(mealSessionPage([]))
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'BaseLoadError' }).exists()).toBe(false)
    mocks.list.mockRejectedValueOnce(new Error('offline'))
    wrapper.getComponent({ name: 'AdminMealSessionToolbar' }).vm.$emit('search')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseLoadError' }).exists()).toBe(true)
    wrapper.getComponent({ name: 'BaseLoadError' }).vm.$emit('retry')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseLoadError' }).exists()).toBe(false)
  })

  it('新增送出成功關閉表單，編輯可取得最新餐次（H3、H6）', async () => {
    const wrapper = mountView()
    await flushPromises()
    mocks.create.mockResolvedValueOnce({ result: true, data: mealSession })
    await wrapper.get('button').trigger('click')
    const dialog = wrapper.getComponent(DialogStub)
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('editSession')).toBeNull()
    dialog.vm.$emit('submit', mealSessionForm)
    await flushPromises()
    expect(dialog.props('modelValue')).toBe(false)
    const edit = wrapper
      .findAll('[data-column="操作"] button')
      .find((button) => button.text() === '編輯')
    await edit!.trigger('click')
    await flushPromises()
    expect(mocks.getById).toHaveBeenCalledExactlyOnceWith(18)
    expect(dialog.props('editSession')).toEqual(mealSession)
  })

  it('發布、收單與重新開放由畫面按鈕呼叫同一組動作（H7、H9、H10）', async () => {
    const wrapper = mountView()
    await flushPromises()
    const published = { ...mealSession, status: 'published' as const, is_accepting_orders: true }
    const closed = { ...mealSession, status: 'closed' as const }
    mocks.publish.mockResolvedValue({ result: true, data: published })
    mocks.list.mockResolvedValue(mealSessionPage([published]))
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '發布')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-column="狀態"]').text()).toBe('接單中')
    expect(wrapper.get('[data-column="操作"]').text()).toBe('菜色編輯收單取消')
    mocks.close.mockResolvedValueOnce({ result: true, data: closed })
    mocks.list.mockResolvedValue(mealSessionPage([closed]))
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '收單')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-column="操作"]').text()).toBe('菜色編輯重新開放取消')
    mocks.list.mockResolvedValue(mealSessionPage([published]))
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '重新開放')!
      .trigger('click')
    await flushPromises()
    expect(mocks.publish).toHaveBeenCalledTimes(2)
    expect(mocks.close).toHaveBeenCalledExactlyOnceWith(18)
  })

  it('截止已過的發布／重開停用並顯示提示；已取消灰色且只保留菜色（H11、H14、H15、J1）', async () => {
    const past = '2026-11-01T02:30:00Z'
    mocks.list.mockResolvedValueOnce(
      mealSessionPage([
        { ...mealSession, order_cutoff_at: past },
        { ...mealSession, id: 19, status: 'closed', order_cutoff_at: past },
        { ...mealSession, id: 20, status: 'published', order_cutoff_at: past },
        { ...mealSession, id: 21, status: 'cancelled' },
      ]),
    )
    const wrapper = mountView()
    await flushPromises()
    expect(wrapper.get('[data-column="狀態"] [data-row="18"]').text()).toBe('草稿・已過截止')
    expect(wrapper.get('[data-column="狀態"] [data-row="20"]').text()).toBe('已截止')
    expect(wrapper.get('[data-column="操作"] [data-row="20"]').text()).toBe('菜色編輯取消')
    const disabled = wrapper.findAll('[data-tooltip="請先延後收單截止"] button')
    expect(disabled).toHaveLength(2)
    expect(disabled.every((button) => button.attributes('disabled') !== undefined)).toBe(true)
    const cancelledActions = wrapper.get('[data-column="操作"] [data-row="21"]')
    expect(cancelledActions.text()).toBe('菜色')
    await cancelledActions.get('button').trigger('click')
    expect(mocks.push).toHaveBeenCalledExactlyOnceWith({
      name: 'admin-restaurant-session-items',
      params: { id: 21 },
    })
    expect(wrapper.get('[data-column="供餐日"] [data-row="21"] span').classes()).toContain(
      'text-gray-400',
    )
  })
})
