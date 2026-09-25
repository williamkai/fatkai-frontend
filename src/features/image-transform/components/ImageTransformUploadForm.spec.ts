import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ImageTransformUploadForm from './ImageTransformUploadForm.vue'

type Props = InstanceType<typeof ImageTransformUploadForm>['$props']

const baseProps = {
  previewUrl: null,
  fileName: null,
  style: 'cartoon',
  isSubmitting: false,
  isPendingLimitReached: false,
} satisfies Props

function mountForm(props: Partial<Props> = {}) {
  return mount(ImageTransformUploadForm, {
    props: { ...baseProps, ...props },
    global: {
      stubs: {
        BaseCard: { template: '<div><slot /></div>' },
        ElIcon: { template: '<i><slot /></i>' },
        ElAlert: { props: ['title'], template: '<div class="alert">{{ title }}</div>' },
        ElButton: {
          props: ['disabled', 'loading'],
          emits: ['click'],
          template:
            '<button type="button" :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
        },
        IEpUpload: true,
        IEpCheck: true,
      },
    },
  })
}

const submitButton = (wrapper: ReturnType<typeof mountForm>) =>
  wrapper.findAll('button').find((button) => button.text() === '開始轉換')

describe('ImageTransformUploadForm', () => {
  it('未選圖時顯示選圖區，送出按鈕停用', () => {
    const wrapper = mountForm()
    expect(wrapper.find('button[aria-label="選擇圖片"]').exists()).toBe(true)
    expect(submitButton(wrapper)?.attributes('disabled')).toBeDefined()
  })

  it('拖曳檔案到選圖區會 emit select', async () => {
    const wrapper = mountForm()
    const file = new File(['x'], 'a.png', { type: 'image/png' })

    await wrapper.get('button[aria-label="選擇圖片"]').trigger('drop', {
      dataTransfer: { files: [file] },
    })

    expect(wrapper.emitted('select')).toEqual([[file]])
  })

  it('選圖後顯示預覽、檔名，可移除並送出', async () => {
    const wrapper = mountForm({ previewUrl: 'blob:preview', fileName: 'a.png' })

    expect(wrapper.get('img').attributes('src')).toBe('blob:preview')
    expect(wrapper.text()).toContain('a.png')

    await wrapper
      .findAll('button')
      .find((button) => button.text() === '移除')
      ?.trigger('click')
    await submitButton(wrapper)?.trigger('click')

    expect(wrapper.emitted('clear')).toHaveLength(1)
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('風格卡片標示目前選取，點擊 emit update:style', async () => {
    const wrapper = mountForm()
    const card = wrapper.get('button[aria-pressed]')

    expect(card.attributes('aria-pressed')).toBe('true')
    await card.trigger('click')
    expect(wrapper.emitted('update:style')).toEqual([['cartoon']])
  })

  it('處理中達上限時顯示提示並停用送出', () => {
    const wrapper = mountForm({
      previewUrl: 'blob:preview',
      fileName: 'a.png',
      isPendingLimitReached: true,
    })

    expect(wrapper.get('.alert').text()).toContain('最多 3 張')
    expect(submitButton(wrapper)?.attributes('disabled')).toBeDefined()
  })
})
