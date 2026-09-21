import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { InviteLocationRead } from '../types'
import { createLocation } from '../test/fixtures'
import InviteLocationsCard from './InviteLocationsCard.vue'

const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const ElButtonStub = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h('button', attrs, slots.default?.())
  },
})

/** 拖曳排序的實際互動交給 vuedraggable（SortableJS）本身，測試只需驗證資料流：
 *  依 modelValue 渲染 #item slot，並提供一顆按鈕模擬「拖曳完成」（反轉順序）。 */
const DraggableStub = defineComponent({
  props: {
    modelValue: { type: Array as () => InviteLocationRead[], default: () => [] },
  },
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

const ElInputStub = defineComponent({
  inheritAttrs: false,
  props: { modelValue: { type: String, default: '' } },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit }) {
    return () =>
      h('textarea', {
        ...attrs,
        value: props.modelValue,
        onInput: (event: Event) =>
          emit('update:modelValue', (event.target as HTMLTextAreaElement).value),
      })
  },
})

function createInviteLocation(overrides: Partial<InviteLocationRead> = {}): InviteLocationRead {
  return {
    id: 1,
    location: createLocation(),
    custom_message: null,
    is_finalized: false,
    sort_order: 0,
    ...overrides,
  }
}

function mountCard(props: {
  locations: InviteLocationRead[]
  editable: boolean
  isSaving?: boolean
  onSave: (data: unknown) => Promise<boolean>
}): VueWrapper {
  return mount(InviteLocationsCard, {
    props,
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        draggable: DraggableStub,
        ElButton: ElButtonStub,
        ElIcon: true,
        ElInput: ElInputStub,
        ElTag: PassthroughStub,
        'i-ep-rank': true,
        'i-ep-map-location': true,
      },
    },
  })
}

describe('InviteLocationsCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('未編輯時依 sort_order 排序顯示，不顯示拖曳把手與輸入框', () => {
    const wrapper = mountCard({
      locations: [
        createInviteLocation({ id: 1, sort_order: 2, location: createLocation({ name: '後排' }) }),
        createInviteLocation({ id: 2, sort_order: 0, location: createLocation({ name: '前排' }) }),
      ],
      editable: true,
      onSave: vi.fn(),
    })

    const names = wrapper.findAll('p.font-bold').map((p) => p.text())
    expect(names.findIndex((t) => t.includes('前排'))).toBeLessThan(
      names.findIndex((t) => t.includes('後排')),
    )
    expect(wrapper.find('textarea').exists()).toBe(false)
    expect(wrapper.find('.location-drag-handle').exists()).toBe(false)
  })

  it('editable=false 時不顯示任何編輯按鈕', () => {
    const wrapper = mountCard({
      locations: [createInviteLocation()],
      editable: false,
      onSave: vi.fn(),
    })

    expect(wrapper.find('[data-test="start-edit-locations"]').exists()).toBe(false)
  })

  it('點擊「編輯」進入編輯模式，顯示拖曳把手與輸入框', async () => {
    const wrapper = mountCard({
      locations: [createInviteLocation({ custom_message: '記得先訂位' })],
      editable: true,
      onSave: vi.fn(),
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')

    expect(wrapper.find('.location-drag-handle').exists()).toBe(true)
    expect(wrapper.get('textarea').element.value).toBe('記得先訂位')
  })

  it('只改文案、沒拖曳：儲存時只送有改動的那幾筆，不帶 order', async () => {
    const onSave = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [
        createInviteLocation({ id: 1, custom_message: '舊文案' }),
        createInviteLocation({ id: 2, custom_message: null }),
      ],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('textarea').setValue('新文案')
    await wrapper.get('[data-test="save-locations"]').trigger('click')

    expect(onSave).toHaveBeenCalledWith({
      locations: [{ invite_location_id: 1, custom_message: '新文案' }],
    })
  })

  it('只拖曳、沒改文案：儲存時只送完整 order，不帶 locations', async () => {
    const onSave = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1 }), createInviteLocation({ id: 2 })],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('[data-test="simulate-reorder"]').trigger('click')
    await wrapper.get('[data-test="save-locations"]').trigger('click')

    expect(onSave).toHaveBeenCalledWith({ order: [2, 1] })
  })

  it('同時改文案跟拖曳：儲存時 locations／order 一起送出', async () => {
    const onSave = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [
        createInviteLocation({ id: 1, custom_message: '舊文案' }),
        createInviteLocation({ id: 2 }),
      ],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('textarea').setValue('新文案')
    await wrapper.get('[data-test="simulate-reorder"]').trigger('click')
    await wrapper.get('[data-test="save-locations"]').trigger('click')

    expect(onSave).toHaveBeenCalledWith({
      locations: [{ invite_location_id: 1, custom_message: '新文案' }],
      order: [2, 1],
    })
  })

  it('都沒改動時按儲存：不呼叫 onSave，直接離開編輯模式', async () => {
    const onSave = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1 })],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('[data-test="save-locations"]').trigger('click')

    expect(onSave).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="start-edit-locations"]').exists()).toBe(true)
  })

  it('點擊「取消」放棄變更，不呼叫 onSave', async () => {
    const onSave = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1, custom_message: '原文案' })],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('textarea').setValue('改到一半')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === '取消')
      ?.trigger('click')

    expect(onSave).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('原文案')
  })

  it('onSave 回傳 false 時停留在編輯模式', async () => {
    const onSave = vi.fn(async () => false)
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1, custom_message: '舊文案' })],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('textarea').setValue('新文案')
    await wrapper.get('[data-test="save-locations"]').trigger('click')

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-test="save-locations"]').exists()).toBe(true)
  })
})
