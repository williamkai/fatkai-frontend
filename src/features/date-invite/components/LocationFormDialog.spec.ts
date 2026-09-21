import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import {
  BaseFormDialogStub,
  createElFormStub,
  ElFormItemStub,
  ElInputStub,
} from '../test/componentStubs'
import type { Location } from '../types'
import LocationFormDialog from './LocationFormDialog.vue'

function createLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 1,
    name: '公園',
    address: '某路 1 號',
    note: '備註',
    image_url: 'https://example.com/img.jpg',
    image_file_id: null,
    map_url: 'https://maps.example.com/1',
    ...overrides,
  }
}

function mountDialog(
  props: { editItem?: Location | null; loading?: boolean } = {},
  validateResult = true,
): ReturnType<typeof mount> {
  return mount(LocationFormDialog, {
    props: { modelValue: true, ...props },
    global: {
      stubs: {
        BaseFormDialog: BaseFormDialogStub,
        ElForm: createElFormStub(validateResult),
        ElFormItem: ElFormItemStub,
        ElInput: ElInputStub,
      },
    },
  })
}

function findInputByPlaceholder(
  wrapper: ReturnType<typeof mount>,
  placeholder: string,
): ReturnType<typeof wrapper.get> {
  return wrapper.get(`input[placeholder="${placeholder}"]`)
}

describe('LocationFormDialog', () => {
  it('新增模式：標題與按鈕文字對應「新增」', () => {
    const wrapper = mountDialog()

    expect(wrapper.get('[data-test="form-dialog"]').attributes('data-title')).toBe('新增地點')
    expect(wrapper.get('[data-test="confirm"]').text()).toBe('確認新增')
  })

  it('編輯模式：預先帶入既有資料，標題與按鈕文字對應「編輯」', () => {
    const wrapper = mountDialog({ editItem: createLocation({ name: '海邊' }) })

    expect(wrapper.get('[data-test="form-dialog"]').attributes('data-title')).toBe('編輯地點')
    expect(wrapper.get('[data-test="confirm"]').text()).toBe('儲存變更')
    expect(
      (findInputByPlaceholder(wrapper, '例如：貓空纜車站').element as HTMLInputElement).value,
    ).toBe('海邊')
    expect((findInputByPlaceholder(wrapper, '地址').element as HTMLInputElement).value).toBe(
      '某路 1 號',
    )
  })

  it('新增模式送出：optional 欄位空字串轉為 null，不帶 id', async () => {
    const wrapper = mountDialog()

    await findInputByPlaceholder(wrapper, '例如：貓空纜車站').setValue('新地點')
    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')?.[0]).toEqual([
      {
        name: '新地點',
        address: null,
        note: null,
        map_url: null,
        image_url: null,
      },
    ])
  })

  it('編輯模式送出：帶上原本的 id', async () => {
    const editItem = createLocation({ id: 9 })
    const wrapper = mountDialog({ editItem })

    await wrapper.get('[data-test="confirm"]').trigger('click')

    const [data, id] = wrapper.emitted('submit')?.[0] ?? []
    expect(id).toBe(9)
    expect(data).toEqual({
      name: '公園',
      address: '某路 1 號',
      note: '備註',
      map_url: 'https://maps.example.com/1',
      image_url: 'https://example.com/img.jpg',
    })
  })

  it('表單驗證失敗時不送出 submit', async () => {
    const wrapper = mountDialog({}, false)

    await wrapper.get('[data-test="confirm"]').trigger('click')

    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('loading 為 true 時確認按鈕停用', () => {
    const wrapper = mountDialog({ loading: true })

    expect(wrapper.get('[data-test="confirm"]').attributes('disabled')).toBeDefined()
  })

  it('填入圖片網址時顯示預覽圖', async () => {
    const wrapper = mountDialog()

    expect(wrapper.find('img').exists()).toBe(false)

    await findInputByPlaceholder(wrapper, '貼上圖片連結（例如手機相簿的分享連結）').setValue(
      'https://example.com/preview.jpg',
    )

    expect(wrapper.get('img').attributes('src')).toBe('https://example.com/preview.jpg')
  })

  it('新增模式關閉對話框時重置表單', async () => {
    const wrapper = mountDialog()
    await findInputByPlaceholder(wrapper, '例如：貓空纜車站').setValue('暫時輸入')

    await wrapper.get('[data-test="close"]').trigger('click')

    expect(
      (findInputByPlaceholder(wrapper, '例如：貓空纜車站').element as HTMLInputElement).value,
    ).toBe('')
  })
})
