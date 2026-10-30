import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ImageTransformCompare from './ImageTransformCompare.vue'

function mountCompare(): ReturnType<typeof mount> {
  return mount(ImageTransformCompare, {
    props: { sourceUrl: '/source', resultUrl: '/result' },
    global: {
      stubs: {
        ImageTransformPicture: {
          props: ['url', 'alt'],
          template: '<img :src="url" :alt="alt" />',
        },
        ElSegmented: {
          props: ['modelValue', 'options'],
          emits: ['update:modelValue'],
          template:
            '<select :value="modelValue" @change="$emit(\'update:modelValue\', $event.target.value)"><option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option></select>',
        },
      },
    },
  })
}

describe('ImageTransformCompare', () => {
  it('預設並排顯示原圖與結果圖，可切換滑桿並調整裁切位置與分隔線', async () => {
    const wrapper = mountCompare()
    expect(wrapper.findAll('figure')).toHaveLength(2)
    expect(wrapper.get('img[alt="原圖"]').attributes('src')).toBe('/source')
    expect(wrapper.get('img[alt="結果圖"]').attributes('src')).toBe('/result')
    await wrapper.get('select[aria-label="比較方式"]').setValue('slider')
    expect(wrapper.findAll('figure')).toHaveLength(0)
    const slider = wrapper.get<HTMLInputElement>('input[aria-label="比較分隔線位置"]')
    expect(slider.element.value).toBe('50')
    expect(wrapper.get('.absolute.inset-0').attributes('style')).toContain('inset(0 50% 0 0)')
    for (const value of [0, 75, 100]) {
      await slider.setValue(String(value))
      expect(wrapper.get('.absolute.inset-0').attributes('style')).toContain(
        `inset(0 ${100 - value}% 0 0)`,
      )
      expect(wrapper.get('.pointer-events-none').attributes('style')).toContain(`left: ${value}%`)
    }
    await wrapper.get('select').setValue('side')
    expect(wrapper.findAll('figure')).toHaveLength(2)
    expect(wrapper.find('input[type="range"]').exists()).toBe(false)
    wrapper.unmount()
  })
})
