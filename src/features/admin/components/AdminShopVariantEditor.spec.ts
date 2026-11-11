import { enableAutoUnmount, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { ElButtonStub, ElInputStub } from '../test/componentStubs'
import type { ProductVariantFormRow } from '../types'
import AdminShopVariantEditor from './AdminShopVariantEditor.vue'

/** 拖曳互動交給 vuedraggable 本身；測試只驗證資料流，並以按鈕模擬「拖曳完成」（反轉順序）。 */
const DraggableStub = defineComponent({
  props: { modelValue: { type: Array as () => ProductVariantFormRow[], default: () => [] } },
  emits: ['update:modelValue'],
  setup(props, { slots, emit }) {
    return () =>
      h('ul', [
        h('button', {
          'data-test': 'simulate-reorder',
          onClick: () => emit('update:modelValue', [...props.modelValue].reverse()),
        }),
        ...props.modelValue.map((element, index) => slots.item?.({ element, index })),
      ])
  },
})

const rows: ProductVariantFormRow[] = [
  { key: 'id-1', id: 1, name: '藍色', price: 390, is_listed: true },
  { key: 'id-2', id: 2, name: '紅色', price: 450, is_listed: false },
]

function mountEditor(
  props: Partial<InstanceType<typeof AdminShopVariantEditor>['$props']> = {},
): ReturnType<typeof mount> {
  return mount(AdminShopVariantEditor, {
    props: { modelValue: rows, ...props },
    global: {
      stubs: {
        draggable: DraggableStub,
        ElInput: ElInputStub,
        ElInputNumber: true,
        ElSwitch: true,
        ElButton: ElButtonStub,
      },
    },
  })
}

function lastEmitted(wrapper: ReturnType<typeof mount>): ProductVariantFormRow[] {
  const events = wrapper.emitted('update:modelValue') as [ProductVariantFormRow[]][]
  return events[events.length - 1]![0]
}

enableAutoUnmount(afterEach)

describe('AdminShopVariantEditor', () => {
  it('編輯名稱、價格與上架狀態只改該列，並以新陣列向外同步', async () => {
    const wrapper = mountEditor()
    await wrapper.findAll('input')[1]!.setValue('酒紅色')
    expect(lastEmitted(wrapper)).toEqual([rows[0], { ...rows[1], name: '酒紅色' }])

    wrapper.findAllComponents({ name: 'ElInputNumber' })[0]!.vm.$emit('update:modelValue', 420)
    expect(lastEmitted(wrapper)[0]).toEqual({ ...rows[0], price: 420 })
    wrapper
      .findAllComponents({ name: 'ElInputNumber' })[0]!
      .vm.$emit('update:modelValue', undefined)
    expect(lastEmitted(wrapper)[0]!.price).toBeNull()

    wrapper.findAllComponents({ name: 'ElSwitch' })[1]!.vm.$emit('update:modelValue', true)
    expect(lastEmitted(wrapper)[1]).toEqual({ ...rows[1], is_listed: true })
    expect(rows[1]!.is_listed).toBe(false)
  })

  it('新增一筆空白規格（預設上架、沒有 id），移除指定列，拖曳後順序向外同步', async () => {
    const wrapper = mountEditor()
    const buttons = (): ReturnType<typeof wrapper.findAll> =>
      wrapper.findAll('button').filter((button) => button.text() !== '' && button.text() !== '⠿')

    await buttons()[2]!.trigger('click')
    const added = lastEmitted(wrapper)
    expect(added).toHaveLength(3)
    expect(added[2]).toMatchObject({ id: null, name: '', price: null, is_listed: true })
    expect(added[2]!.key).not.toBe(rows[0]!.key)

    await buttons()[0]!.trigger('click')
    expect(lastEmitted(wrapper)).toEqual([rows[1]])

    await wrapper.get('[data-test="simulate-reorder"]').trigger('click')
    expect(lastEmitted(wrapper)).toEqual([rows[1], rows[0]])
  })

  it('只剩一筆時不可移除；達上限不可新增；disabled 時全部鎖定', async () => {
    const wrapper = mountEditor({ modelValue: [rows[0]!], maxCount: 1 })
    const named = (text: string): ReturnType<typeof wrapper.get> =>
      wrapper.findAll('button').find((button) => button.text() === text)!
    expect(named('移除').attributes('disabled')).toBeDefined()
    expect(named('新增規格').attributes('disabled')).toBeDefined()

    await wrapper.setProps({ modelValue: rows, maxCount: 50, disabled: true })
    expect(named('移除').attributes('disabled')).toBeDefined()
    expect(named('新增規格').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[aria-label="切換規格 藍色 的上架狀態"]').exists()).toBe(true)
  })
})
