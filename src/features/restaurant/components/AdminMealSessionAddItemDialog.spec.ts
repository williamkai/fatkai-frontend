import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { menuItem } from '../test/mealSessionFixtures'
import AdminMealSessionAddItemDialog from './AdminMealSessionAddItemDialog.vue'

const mocks = vi.hoisted(() => ({ list: vi.fn(), error: vi.fn() }))
vi.mock('../api', () => ({ adminMenuItemAPI: { list: mocks.list } }))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))

function mountDialog(modelValue = true): ReturnType<typeof mount> {
  return mount(AdminMealSessionAddItemDialog, {
    props: { modelValue, addedIds: new Set([7]) },
    global: {
      stubs: {
        BaseFormDialog: {
          name: 'BaseFormDialog',
          props: ['modelValue', 'loading'],
          emits: ['confirm'],
          template:
            '<section><slot v-if="modelValue" /><button data-confirm :disabled="loading" @click="$emit(\'confirm\')">確認加入</button></section>',
        },
        BaseLoading: true,
        BaseLoadError: true,
        BaseEmptyState: true,
        BasePagination: true,
        ElInput: {
          props: ['modelValue', 'disabled'],
          emits: ['update:modelValue'],
          template:
            '<input :value="modelValue" :disabled="disabled" @input="$emit(\'update:modelValue\', $event.target.value)" />',
        },
        ElInputNumber: {
          name: 'ElInputNumber',
          props: ['modelValue', 'min', 'max', 'precision', 'step'],
          emits: ['update:modelValue'],
          template:
            '<input type="number" :value="modelValue" :min="min" :max="max" @input="$emit(\'update:modelValue\', Number($event.target.value))" />',
        },
        ElButton: {
          props: ['disabled', 'nativeType'],
          template: '<button :type="nativeType" :disabled="disabled"><slot /></button>',
        },
        ElForm: { template: '<div><slot /></div>' },
        ElFormItem: { template: '<label><slot /></label>' },
        ElTag: { template: '<span><slot /></span>' },
        ElImage: true,
      },
    },
  })
}

const page = (): object => ({
  result: true,
  data: {
    items: [menuItem, { ...menuItem, id: 8, name: '清蒸魚' }],
    total: 40,
    page: 1,
    per_page: 20,
    total_pages: 2,
  },
})
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.resetAllMocks()
  mocks.list.mockImplementation(async () => page())
})

describe('AdminMealSessionAddItemDialog', () => {
  it('開啟才讀取啟用菜色；關閉再開會重設搜尋與選擇（J3）', async () => {
    const wrapper = mountDialog(false)
    await flushPromises()
    expect(mocks.list).not.toHaveBeenCalled()
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledExactlyOnceWith({
      page: 1,
      per_page: 20,
      keyword: '',
      is_active: true,
    })
    await wrapper.get('input[aria-label="搜尋菜色"]').setValue('  魚  ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 20,
      keyword: '魚',
      is_active: true,
    })
    const pagination = wrapper.getComponent({ name: 'BasePagination' })
    pagination.vm.$emit('change', 2)
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 2,
      per_page: 20,
      keyword: '魚',
      is_active: true,
    })
    await wrapper.get('button[aria-pressed="false"]:not([disabled])').trigger('click')
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(wrapper.find('button[aria-pressed="true"]').exists()).toBe(false)
    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 20,
      keyword: '',
      is_active: true,
    })
  })

  it('已加入者停用並顯示標籤；選擇後 emit 單道菜與份數，由父層決定關閉（J2、J3、J5）', async () => {
    const wrapper = mountDialog()
    await flushPromises()
    const options = wrapper.findAll('button[aria-pressed]')
    expect(options[0]!.attributes('disabled')).toBeDefined()
    expect(options[0]!.text()).toContain('已加入')
    await options[1]!.trigger('click')
    await wrapper.get('input[type="number"]').setValue(30)
    await wrapper.get('[data-confirm]').trigger('click')
    expect(wrapper.emitted('submit')).toEqual([[8, 30]])
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.get('input[type="number"]').element).toHaveProperty('value', '30')
  })

  it.each([0, 10000, 1.5])(
    '份數 %s 無效不 emit，輸入元件限制 1～9999 整數（J4）',
    async (capacity) => {
      const wrapper = mountDialog()
      await flushPromises()
      await wrapper.findAll('button[aria-pressed]')[1]!.trigger('click')
      const input = wrapper.getComponent({ name: 'ElInputNumber' })
      expect(input.props()).toMatchObject({ min: 1, max: 9999, precision: 0, step: 1 })
      await wrapper.get('input[type="number"]').setValue(capacity)
      await wrapper.get('[data-confirm]').trigger('click')
      expect(wrapper.emitted('submit')).toBeUndefined()
      expect(wrapper.get('[role="alert"]').text()).toBe('份數必須是 1～9,999 的整數')
    },
  )

  it('尚未選擇、送出中及選擇已被別處加入時不 emit', async () => {
    const wrapper = mountDialog()
    await flushPromises()
    await wrapper.get('[data-confirm]').trigger('click')
    expect(wrapper.get('[role="alert"]').text()).toBe('請選擇尚未加入的菜色')
    await wrapper.findAll('button[aria-pressed]')[1]!.trigger('click')
    await wrapper.setProps({ loading: true })
    wrapper.getComponent({ name: 'BaseFormDialog' }).vm.$emit('confirm')
    await flushPromises()
    expect(wrapper.emitted('submit')).toBeUndefined()
    await wrapper.setProps({ loading: false, addedIds: new Set([7, 8]) })
    await wrapper.get('[data-confirm]').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('讀取失敗提供重試；零筆顯示空狀態', async () => {
    mocks.list.mockRejectedValueOnce(new Error('read failed'))
    const wrapper = mountDialog()
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseLoadError' }).exists()).toBe(true)
    mocks.list.mockResolvedValueOnce({ result: true, data: { items: [], total: 0 } })
    wrapper.getComponent({ name: 'BaseLoadError' }).vm.$emit('retry')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'BaseLoadError' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'BaseEmptyState' }).exists()).toBe(true)
  })
})
