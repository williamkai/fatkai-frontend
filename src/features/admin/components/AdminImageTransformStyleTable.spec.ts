import { enableAutoUnmount, mount } from '@vue/test-utils'
import { defineComponent, h, type PropType } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { createTableColumnStub, ElButtonStub, SlotStub } from '../test/componentStubs'
import { createImageTransformStyle } from '../test/fixtures'
import type { ImageTransformStyleAdminRead } from '../types'
import AdminImageTransformStyleTable from './AdminImageTransformStyleTable.vue'

const TableStub = defineComponent({
  name: 'ElTable',
  props: {
    data: { type: Array as PropType<ImageTransformStyleAdminRead[]>, required: true },
    emptyText: String,
  },
  setup(props, { slots }) {
    return () => h('section', props.data.length ? slots.default?.() : props.emptyText)
  },
})

function mountTable(
  style: ImageTransformStyleAdminRead = createImageTransformStyle(),
  props: Partial<InstanceType<typeof AdminImageTransformStyleTable>['$props']> = {},
): ReturnType<typeof mount> {
  return mount(AdminImageTransformStyleTable, {
    props: { styles: [style], isLoading: false, togglingId: null, ...props },
    global: {
      stubs: {
        BaseCard: SlotStub,
        BaseLoading: true,
        ElTable: TableStub,
        ElTableColumn: createTableColumnStub(style),
        ElSwitch: true,
        ElButton: ElButtonStub,
        ElIcon: SlotStub,
        IEpPlus: true,
        IEpEdit: true,
        IEpDelete: true,
      },
    },
  })
}

enableAutoUnmount(afterEach)

describe('AdminImageTransformStyleTable', () => {
  it('顯示風格與模型，新增、編輯及刪除 emit 正確目標', async () => {
    const style = createImageTransformStyle()
    const wrapper = mountTable(style)
    expect(wrapper.text()).toContain(style.name)
    expect(wrapper.text()).toContain(style.description)
    expect(wrapper.text()).toContain(style.params.base_model)
    await wrapper.get('button').trigger('click')
    await wrapper.get(`button[aria-label="編輯風格 ${style.name}"]`).trigger('click')
    await wrapper.get(`button[aria-label="刪除風格 ${style.name}"]`).trigger('click')
    expect(wrapper.emitted('create')).toEqual([[]])
    expect(wrapper.emitted('edit')).toEqual([[style]])
    expect(wrapper.emitted('delete')).toEqual([[style]])
  })

  it('停用風格切換時只接受 boolean true，切換中顯示 loading 並鎖定其他列', async () => {
    const style = createImageTransformStyle({ is_active: false, description: '' })
    const wrapper = mountTable(style, { togglingId: 2 })
    const toggle = wrapper.getComponent({ name: 'ElSwitch' })
    expect(toggle.attributes('aria-label')).toBe(`啟用風格 ${style.name}`)
    expect(toggle.attributes('disabled')).toBe('true')
    await wrapper.setProps({ togglingId: style.id })
    expect(toggle.attributes('loading')).toBe('true')
    expect(toggle.attributes('disabled')).toBe('false')
    toggle.vm.$emit('change', true)
    toggle.vm.$emit('change', 'true')
    expect(wrapper.emitted('toggle-active')).toEqual([
      [style, true],
      [style, false],
    ])
    expect(style.is_active).toBe(false)
  })

  it('空清單傳入 table 的空狀態，載入時啟用遮罩', () => {
    const wrapper = mountTable(createImageTransformStyle(), { styles: [], isLoading: true })
    expect(wrapper.text()).toContain('尚未建立任何風格')
    expect(wrapper.find('button[aria-label^="編輯風格"]').exists()).toBe(false)
    expect(wrapper.getComponent({ name: 'BaseLoading' }).attributes('active')).toBe('true')
  })
})
