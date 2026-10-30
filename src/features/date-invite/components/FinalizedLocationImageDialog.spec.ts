import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import {
  BaseFormDialogStub,
  createElFormStub,
  ElFormItemStub,
  ElInputStub,
} from '../test/componentStubs'
import type { Location } from '../types'
import FinalizedLocationImageDialog from './FinalizedLocationImageDialog.vue'

function createLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 1,
    name: '海邊',
    address: null,
    note: null,
    image_url: 'https://example.com/dead.jpg',
    image_file_id: null,
    map_url: null,
    ...overrides,
  }
}

function mountDialog(location: Location | null = createLocation()): ReturnType<typeof mount> {
  return mount(FinalizedLocationImageDialog, {
    props: { modelValue: true, location },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElForm: createElFormStub(true),
        ElFormItem: ElFormItemStub,
        ElInput: ElInputStub,
      },
    },
  })
}

describe('FinalizedLocationImageDialog', () => {
  it('開啟時帶入快照目前的圖片網址', () => {
    const wrapper = mountDialog()

    expect(
      (wrapper.get('input[placeholder="貼上新的圖片連結"]').element as HTMLInputElement).value,
    ).toBe('https://example.com/dead.jpg')
  })

  it('送出新網址：只帶 image_url', async () => {
    const wrapper = mountDialog()

    await wrapper
      .get('input[placeholder="貼上新的圖片連結"]')
      .setValue(' https://example.com/new.jpg ')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([{ image_url: 'https://example.com/new.jpg' }])
  })

  it('清空網址送出：image_url 為 null', async () => {
    const wrapper = mountDialog()

    await wrapper.get('input[placeholder="貼上新的圖片連結"]').setValue('')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([{ image_url: null }])
  })

  it('loading 時不重複送出', async () => {
    const wrapper = mount(FinalizedLocationImageDialog, {
      props: { modelValue: true, location: createLocation(), loading: true },
      global: {
        stubs: {
          BaseFormDialog: BaseFormDialogStub,
          ElForm: createElFormStub(true),
          ElFormItem: ElFormItemStub,
          ElInput: ElInputStub,
        },
      },
    })

    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')).toBeUndefined()
  })
})
