import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { ElCheckboxStub, ElInputStub } from '../test/componentStubs'
import type { InviteLocationInput, Location } from '../types'
import LocationMultiSelect from './LocationMultiSelect.vue'

const stubs = { ElCheckbox: ElCheckboxStub, ElInput: ElInputStub }

function createLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 1,
    name: '公園',
    address: null,
    note: null,
    image_url: null,
    image_file_id: null,
    map_url: null,
    ...overrides,
  }
}

describe('LocationMultiSelect', () => {
  it('options 為空時顯示提示文字', () => {
    const wrapper = mount(LocationMultiSelect, {
      props: { modelValue: [], options: [] },
      global: { stubs },
    })

    expect(wrapper.text()).toContain('還沒有地點庫項目，請先到地點庫新增')
  })

  it('未勾選的地點不顯示留言輸入框', () => {
    const wrapper = mount(LocationMultiSelect, {
      props: { modelValue: [], options: [createLocation()] },
      global: { stubs },
    })

    expect(wrapper.findComponent(ElInputStub).exists()).toBe(false)
  })

  it('勾選地點時送出 update:modelValue 加入該地點，並顯示留言輸入框', async () => {
    const wrapper = mount(LocationMultiSelect, {
      props: { modelValue: [], options: [createLocation({ id: 3 })] },
      global: { stubs },
    })

    await wrapper.get('input[type="checkbox"]').setValue(true)

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([
      [{ location_id: 3, custom_message: '' }],
    ])
  })

  it('取消勾選時從 modelValue 移除該地點', async () => {
    const modelValue: InviteLocationInput[] = [{ location_id: 3, custom_message: '備註' }]
    const wrapper = mount(LocationMultiSelect, {
      props: { modelValue, options: [createLocation({ id: 3 })] },
      global: { stubs },
    })

    await wrapper.get('input[type="checkbox"]').setValue(false)

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([[]])
  })

  it('編輯留言時只更新對應地點的 custom_message', async () => {
    const modelValue: InviteLocationInput[] = [{ location_id: 3, custom_message: '' }]
    const wrapper = mount(LocationMultiSelect, {
      props: { modelValue, options: [createLocation({ id: 3 })] },
      global: { stubs },
    })

    await wrapper.get('input:not([type="checkbox"])').setValue('記得帶外套')

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([
      [{ location_id: 3, custom_message: '記得帶外套' }],
    ])
  })
})
