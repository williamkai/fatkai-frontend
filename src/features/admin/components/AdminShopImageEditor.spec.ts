import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ElButtonStub } from '../test/componentStubs'
import type { ProductImageFormItem } from '../types'
import AdminShopImageEditor from './AdminShopImageEditor.vue'

/** 拖曳互動交給 vuedraggable 本身；測試只驗證資料流，並以按鈕模擬「拖曳完成」（反轉順序）。 */
const DraggableStub = defineComponent({
  props: { modelValue: { type: Array as () => ProductImageFormItem[], default: () => [] } },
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

const images: ProductImageFormItem[] = [
  { file_id: 1, url: '/v1/files/public/a.png' },
  { file_id: 2, url: '/v1/files/public/b.png' },
]
const png = (name: string): File => new File(['x'], name, { type: 'image/png' })

function mountEditor(
  props: Partial<InstanceType<typeof AdminShopImageEditor>['$props']> = {},
): ReturnType<typeof mount> {
  return mount(AdminShopImageEditor, {
    props: { modelValue: images, upload: vi.fn().mockResolvedValue([]), ...props },
    global: { stubs: { draggable: DraggableStub, ElButton: ElButtonStub } },
  })
}

async function pickFiles(wrapper: ReturnType<typeof mount>, files: File[]): Promise<void> {
  const input = wrapper.get<HTMLInputElement>('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: files, configurable: true })
  await input.trigger('change')
  await flushPromises()
}

function lastEmitted(wrapper: ReturnType<typeof mount>): ProductImageFormItem[] {
  const events = wrapper.emitted('update:modelValue') as [ProductImageFormItem[]][]
  return events[events.length - 1]![0]
}

enableAutoUnmount(afterEach)

describe('AdminShopImageEditor', () => {
  it('依順序顯示縮圖，只有第一張標示封面；移除與拖曳後向外同步', async () => {
    const wrapper = mountEditor()
    const shown = wrapper.findAll('img')
    expect(shown.map((image) => image.attributes('src'))).toEqual([
      expect.stringContaining('/v1/files/public/a.png'),
      expect.stringContaining('/v1/files/public/b.png'),
    ])
    expect(wrapper.findAll('li')[0]!.text()).toContain('封面')
    expect(wrapper.findAll('li')[1]!.text()).not.toContain('封面')

    await wrapper.get('[aria-label="移除商品圖片 1"]').trigger('click')
    expect(lastEmitted(wrapper)).toEqual([images[1]])
    await wrapper.get('[data-test="simulate-reorder"]').trigger('click')
    expect(lastEmitted(wrapper)).toEqual([images[1], images[0]])
  })

  it('選檔後立即上傳，成功的圖片接在後面；重複的檔案不重複加入', async () => {
    const added: ProductImageFormItem = { file_id: 3, url: '/v1/files/public/c.png' }
    const upload = vi.fn().mockResolvedValue([images[0], added])
    const wrapper = mountEditor({ upload })
    const files = [png('a.png'), png('c.png')]

    await pickFiles(wrapper, files)

    expect(upload).toHaveBeenCalledWith(files)
    expect(lastEmitted(wrapper)).toEqual([...images, added])
    expect(wrapper.get<HTMLInputElement>('input[type="file"]').element.value).toBe('')
  })

  it('只上傳剩餘張數內的檔案；沒選檔或全部上傳失敗時不變更清單', async () => {
    const upload = vi.fn().mockResolvedValue([])
    const wrapper = mountEditor({ upload, maxCount: 3 })

    await pickFiles(wrapper, [png('c.png'), png('d.png')])
    expect(upload).toHaveBeenCalledWith([expect.objectContaining({ name: 'c.png' })])
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    upload.mockClear()
    await pickFiles(wrapper, [])
    expect(upload).not.toHaveBeenCalled()
  })

  it('達上限、上傳中或 disabled 時不可再加入圖片', async () => {
    const wrapper = mountEditor({ maxCount: 2 })
    const addButton = (): ReturnType<typeof wrapper.get> =>
      wrapper.findAll('button').find((button) => /加入圖片|上傳中/.test(button.text()))!
    const click = vi.spyOn(wrapper.get<HTMLInputElement>('input[type="file"]').element, 'click')
    expect(addButton().attributes('disabled')).toBeDefined()

    await wrapper.setProps({ maxCount: 10 })
    await addButton().trigger('click')
    expect(click).toHaveBeenCalledOnce()

    await wrapper.setProps({ uploading: true })
    expect(addButton().text()).toBe('上傳中')
    expect(addButton().attributes('disabled')).toBeDefined()
    await wrapper.setProps({ uploading: false, disabled: true })
    expect(addButton().attributes('disabled')).toBeDefined()
  })
})
