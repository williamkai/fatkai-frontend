import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

import BaseImageUploadTrigger from './BaseImageUploadTrigger.vue'

type Props = InstanceType<typeof BaseImageUploadTrigger>['$props']

function mountTrigger(props: Props) {
  return mount(BaseImageUploadTrigger, {
    props,
    global: {
      stubs: { ElIcon: { template: '<i><slot /></i>' }, IEpUpload: true, IEpLoading: true },
    },
  })
}

const uploadButtons = (wrapper: ReturnType<typeof mountTrigger>) =>
  wrapper.findAll('button[aria-label="上傳代表圖片"]')
const replaceButtons = (wrapper: ReturnType<typeof mountTrigger>) =>
  wrapper.findAll('button[aria-label="更換代表圖片"]')

describe('BaseImageUploadTrigger', () => {
  it('card：沒有圖片時是整塊上傳遮罩，有圖片時改成角落更換按鈕', () => {
    const empty = mountTrigger({ variant: 'card', hasImage: false })
    expect(uploadButtons(empty)).toHaveLength(1)
    expect(empty.get('button[aria-label=\"上傳代表圖片\"]').classes()).toContain('inset-0')
    expect(replaceButtons(empty)).toHaveLength(0)

    const withImage = mountTrigger({ variant: 'card', hasImage: true })
    expect(replaceButtons(withImage)).toHaveLength(1)
    expect(withImage.get('button[aria-label=\"更換代表圖片\"]').classes()).toContain('bottom-1')
    expect(uploadButtons(withImage)).toHaveLength(0)
  })

  it('thumb：只在沒有圖片時顯示遮罩，有圖片時整個不渲染（連 file input 都沒有）', () => {
    const empty = mountTrigger({ variant: 'thumb', hasImage: false, rounded: true })
    expect(uploadButtons(empty)).toHaveLength(1)
    expect(empty.get('button[aria-label=\"上傳代表圖片\"]').classes()).toContain('rounded-full')

    const withImage = mountTrigger({ variant: 'thumb', hasImage: true })
    expect(withImage.find('button').exists()).toBe(false)
    expect(withImage.find('input[type="file"]').exists()).toBe(false)
  })

  it('card 遮罩用大圖示、thumb 遮罩用小圖示；未設 rounded 不加圓角', () => {
    const card = mountTrigger({ variant: 'card', hasImage: false })
    const thumb = mountTrigger({ variant: 'thumb', hasImage: false })

    expect(card.get('button i').classes()).toContain('text-2xl')
    expect(thumb.get('button i').classes()).toContain('text-xs')
    expect(card.get('button').classes()).not.toContain('rounded-full')
  })

  it('action：一律顯示，依有無圖片切換上傳／更換標籤', () => {
    expect(uploadButtons(mountTrigger({ variant: 'action', hasImage: false }))).toHaveLength(1)
    expect(replaceButtons(mountTrigger({ variant: 'action', hasImage: true }))).toHaveLength(1)
  })

  it('點按鈕會開啟檔案選擇，且不冒泡到外層（避免觸發卡片點擊）', async () => {
    const outerClick = vi.fn()
    const wrapper = mount(
      {
        components: { BaseImageUploadTrigger },
        template:
          '<div @click="outerClick"><BaseImageUploadTrigger variant="action" :has-image="false" /></div>',
        setup: () => ({ outerClick }),
      },
      { global: { stubs: { ElIcon: true, IEpUpload: true, IEpLoading: true } } },
    )
    const input = wrapper.get('input[type="file"]')
    expect(input.attributes('tabindex')).toBe('-1')
    expect(input.attributes('aria-hidden')).toBe('true')
    const clickSpy = vi.spyOn(input.element as HTMLInputElement, 'click')

    await wrapper.get('button').trigger('click')

    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(outerClick).not.toHaveBeenCalled()
  })

  it('選到檔案 emit select 並清空 input，讓同一個檔案可以再選一次；取消選檔不 emit', async () => {
    const wrapper = mountTrigger({ variant: 'card', hasImage: false })
    const input = wrapper.get('input[type="file"]')
    expect(input.attributes('tabindex')).toBe('-1')
    expect(input.attributes('aria-hidden')).toBe('true')
    const file = new File(['bytes'], 'photo.png', { type: 'image/png' })
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })

    await input.trigger('change')

    expect(wrapper.emitted('select')).toEqual([[file]])
    expect((input.element as HTMLInputElement).value).toBe('')

    Object.defineProperty(input.element, 'files', { value: [], configurable: true })
    await input.trigger('change')
    expect(wrapper.emitted('select')).toHaveLength(1)
  })

  it('disabled 時停用按鈕；loading 時換成轉圈並強制顯示', () => {
    const overlay = mountTrigger({
      variant: 'card',
      hasImage: false,
      disabled: true,
      loading: true,
    })
    const overlayButton = overlay.get('button')
    expect(overlayButton.attributes('disabled')).toBeDefined()
    expect(overlayButton.classes()).toContain('bg-black/40')
    expect(overlay.find('i-ep-loading-stub').exists()).toBe(true)
    expect(overlay.find('i-ep-upload-stub').exists()).toBe(false)

    const corner = mountTrigger({ variant: 'card', hasImage: true, loading: true })
    expect(corner.get('button').classes()).not.toContain('md:opacity-0')

    const idle = mountTrigger({ variant: 'card', hasImage: true })
    expect(idle.get('button').attributes('disabled')).toBeUndefined()
    expect(idle.get('button').classes()).not.toContain('md:opacity-0')
    expect(idle.find('i-ep-upload-stub').exists()).toBe(true)
  })
})
