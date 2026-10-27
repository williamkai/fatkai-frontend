import { enableAutoUnmount, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveApiUrl } from '@/core/utils/url'
import TrainingExerciseImage from './TrainingExerciseImage.vue'

enableAutoUnmount(afterEach)

describe('TrainingExerciseImage', () => {
  it('解析 API 圖片，提供鍵盤預覽及載入／錯誤替代內容', async () => {
    const preview = vi.fn()
    const image = defineComponent({
      props: ['src', 'previewSrcList', 'alt'],
      setup(_, { expose, slots }) {
        expose({ showPreview: preview })
        return () => h('div', [slots.placeholder?.(), slots.error?.()])
      },
    })
    const wrapper = mount(TrainingExerciseImage, {
      props: { name: '臥推', part: '胸', imageUrl: '/media/bench.png' },
      global: { stubs: { ElImage: image } },
    })
    const display = wrapper.getComponent(image)
    expect(display.props()).toMatchObject({
      src: resolveApiUrl('/media/bench.png'),
      previewSrcList: [resolveApiUrl('/media/bench.png')],
      alt: '臥推',
    })
    expect(display.attributes('aria-label')).toBe('檢視臥推圖片')
    expect(wrapper.get('[aria-label="臥推圖片無法載入"]').text()).toBe('💪')
    expect(wrapper.find('.animate-pulse').exists()).toBe(true)
    await display.trigger('keydown.enter')
    await display.trigger('keydown.space')
    expect(preview).toHaveBeenCalledTimes(2)
    await wrapper.setProps({ imageUrl: null })
    expect(display.props('src')).toBe('/images/library/exercise/chest-1.png')
  })

  it('未知部位無圖片時顯示有 accessible name 的 emoji', () => {
    const wrapper = mount(TrainingExerciseImage, {
      props: { name: '特殊動作', part: '其他', imageUrl: null },
    })
    expect(wrapper.get('[role="img"]').attributes('aria-label')).toBe('特殊動作')
    expect(wrapper.text()).toBe('💪')
  })
})
