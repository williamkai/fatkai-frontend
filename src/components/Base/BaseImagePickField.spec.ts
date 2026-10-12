import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import BaseImagePickField from './BaseImagePickField.vue'

type Props = InstanceType<typeof BaseImagePickField>['$props']

function mountField(props: Props) {
  return mount(BaseImagePickField, {
    props,
    global: { stubs: { ElIcon: { template: '<i><slot /></i>' }, IEpUpload: true } },
  })
}

describe('BaseImagePickField', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
  })

  it('選檔後 emit select，由使用端決定是否接受', async () => {
    const wrapper = mountField({ modelValue: null })
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    const input = wrapper.get('input[type="file"]')
    expect(input.attributes('tabindex')).toBe('-1')
    expect(input.attributes('aria-hidden')).toBe('true')
    Object.defineProperty(input.element, 'files', { value: [file] })

    await input.trigger('change')

    expect(wrapper.emitted('select')).toEqual([[file]])
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('有檔案時顯示預覽與檔名，移除會 emit null，換檔時釋放舊預覽', async () => {
    const wrapper = mountField({ modelValue: new File(['x'], 'a.png', { type: 'image/png' }) })

    expect(wrapper.get('img').attributes('src')).toBe('blob:preview')
    expect(wrapper.text()).toContain('a.png')

    await wrapper.get('button.text-indigo-500').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[null]])

    await wrapper.setProps({ modelValue: null })
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
    expect(wrapper.find('img').exists()).toBe(false)
  })

  it('卸載時釋放預覽 URL', () => {
    const wrapper = mountField({ modelValue: new File(['x'], 'a.png', { type: 'image/png' }) })
    wrapper.unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
  })
})
