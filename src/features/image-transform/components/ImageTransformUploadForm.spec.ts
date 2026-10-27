import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createOptions } from '../test/fixtures'
import ImageTransformUploadForm from './ImageTransformUploadForm.vue'

type Props = InstanceType<typeof ImageTransformUploadForm>['$props']

const options = createOptions()

const baseProps = {
  previewUrl: null,
  fileName: null,
  styles: options.styles,
  limits: options.limits,
  styleId: 1,
  params: { strength: 0.5, steps: 25, guidance_scale: 7.5, seed: null },
  isOptionsLoading: false,
  isOptionsError: false,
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
        ElCollapse: { template: '<div><slot /></div>' },
        ElCollapseItem: { template: '<div><slot /></div>' },
        ElSlider: {
          name: 'ElSlider',
          props: ['modelValue', 'ariaLabel'],
          emits: ['update:modelValue'],
          template:
            '<input class="slider" :aria-label="ariaLabel" :value="modelValue" @change="$emit(\'update:modelValue\', Number($event.target.value))" />',
        },
        ElInputNumber: {
          props: ['modelValue', 'ariaLabel'],
          emits: ['update:modelValue'],
          template:
            '<input class="seed" :aria-label="ariaLabel" :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value === \'\' ? null : Number($event.target.value))" />',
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
  afterEach(() => vi.restoreAllMocks())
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

  it('風格卡片來自選項並標示目前選取，點擊 emit select-style', async () => {
    const wrapper = mountForm()
    const cards = wrapper.findAll('button[aria-pressed]')

    expect(cards).toHaveLength(2)
    expect(cards[0]?.text()).toContain('動畫風格')
    expect(cards[0]?.attributes('aria-pressed')).toBe('true')
    await cards[1]?.trigger('click')
    expect(wrapper.emitted('select-style')).toEqual([[2]])
  })

  it('進階設定調整參數會 emit 整包新參數，seed 清空為 null', async () => {
    const wrapper = mountForm({ params: { ...baseProps.params, seed: 42 } })

    await wrapper.get('input[aria-label="生成步數"]').setValue('30')
    await wrapper.get('input.seed').setValue('')

    expect(wrapper.emitted('update:params')).toEqual([
      [{ strength: 0.5, steps: 30, guidance_scale: 7.5, seed: 42 }],
      [{ strength: 0.5, steps: 25, guidance_scale: 7.5, seed: null }],
    ])
  })

  it('沒有可用風格時顯示提示並停用送出', () => {
    const wrapper = mountForm({
      previewUrl: 'blob:preview',
      fileName: 'a.png',
      styles: [],
      styleId: null,
    })

    expect(wrapper.text()).toContain('目前沒有可用的風格')
    expect(submitButton(wrapper)?.attributes('disabled')).toBeDefined()
  })

  it('選項載入失敗時可重新載入', async () => {
    const wrapper = mountForm({ styles: [], styleId: null, limits: null, isOptionsError: true })

    await wrapper
      .findAll('button')
      .find((button) => button.text() === '重新載入')
      ?.trigger('click')
    expect(wrapper.emitted('retry-options')).toHaveLength(1)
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

  it('點擊選圖開啟 input，選取同一個檔案兩次皆可送出，取消選檔不 emit', async () => {
    const wrapper = mountForm()
    const input = wrapper.get<HTMLInputElement>('input[type="file"]')
    const click = vi.spyOn(input.element, 'click').mockImplementation(() => undefined)
    await wrapper.get('button[aria-label="選擇圖片"]').trigger('click')
    expect(click).toHaveBeenCalledTimes(1)
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    await input.trigger('change')
    expect(input.element.value).toBe('')
    await input.trigger('change')
    expect(wrapper.emitted('select')).toEqual([[file], [file]])
    Object.defineProperty(input.element, 'files', { configurable: true, value: [] })
    await input.trigger('change')
    expect(wrapper.emitted('select')).toHaveLength(2)
    wrapper.unmount()
  })

  it('拖曳會更新高亮，離開或空檔案 drop 清除高亮；送出中不接收 drop', async () => {
    const wrapper = mountForm()
    const dropzone = wrapper.get('button[aria-label="選擇圖片"]')
    await dropzone.trigger('dragover')
    expect(dropzone.classes()).toContain('border-indigo-400')
    await dropzone.trigger('dragleave')
    expect(dropzone.classes()).toContain('border-gray-200')
    await dropzone.trigger('dragover')
    await dropzone.trigger('drop', { dataTransfer: { files: [] } })
    expect(dropzone.classes()).toContain('border-gray-200')
    expect(wrapper.emitted('select')).toBeUndefined()
    await wrapper.setProps({ isSubmitting: true })
    await dropzone.trigger('drop', { dataTransfer: { files: [new File(['x'], 'a.png')] } })
    expect(wrapper.emitted('select')).toBeUndefined()
    expect(submitButton(wrapper)?.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })

  it('滑桿陣列取第一值，空陣列不更新；seed 數字保留且可恢復預設', async () => {
    const wrapper = mountForm()
    const slider = wrapper.findAllComponents({ name: 'ElSlider' })[0]
    expect(slider).toBeDefined()
    slider!.vm.$emit('update:modelValue', [0.8])
    expect(wrapper.emitted('update:params')).toEqual([[{ ...baseProps.params, strength: 0.8 }]])
    slider!.vm.$emit('update:modelValue', [])
    expect(wrapper.emitted('update:params')).toHaveLength(1)
    await wrapper.get('input.seed').setValue('42')
    expect(wrapper.emitted('update:params')?.[1]).toEqual([{ ...baseProps.params, seed: 42 }])
    await wrapper
      .findAll('button')
      .find((button) => button.text() === '恢復風格預設')!
      .trigger('click')
    expect(wrapper.emitted('reset-params')).toEqual([[]])
    wrapper.unmount()
  })
})
