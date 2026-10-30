import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { ElButtonStub, SlotStub } from '../test/componentStubs'
import { createGenerationParams, createModelInventory } from '../test/fixtures'
import { filterSd15Models } from '../utils/imageTransformParams'
import AdminImageTransformTrialPanel from './AdminImageTransformTrialPanel.vue'

function mountPanel(
  props: Partial<InstanceType<typeof AdminImageTransformTrialPanel>['$props']> = {},
): ReturnType<typeof mount> {
  const { models } = createModelInventory()
  return mount(AdminImageTransformTrialPanel, {
    props: {
      selectedFile: null,
      params: createGenerationParams(),
      isSubmitting: false,
      checkpoints: filterSd15Models(models, 'checkpoint'),
      loras: filterSd15Models(models, 'lora'),
      ...props,
    },
    global: {
      stubs: {
        BaseCard: SlotStub,
        BaseImagePickField: true,
        AdminGenerationParamsForm: true,
        ElForm: SlotStub,
        ElFormItem: SlotStub,
        ElButton: ElButtonStub,
      },
    },
  })
}

enableAutoUnmount(afterEach)

describe('AdminImageTransformTrialPanel', () => {
  it('沒有原圖停用送出，選圖 emit file；非空 model 更新不誤發 clear', async () => {
    const wrapper = mountPanel()
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('submit')).toBeUndefined()
    const picker = wrapper.getComponent({ name: 'BaseImagePickField' })
    const file = new File(['image'], 'trial.png', { type: 'image/png' })
    picker.vm.$emit('select', file)
    picker.vm.$emit('update:modelValue', file)
    expect(wrapper.emitted('select')).toEqual([[file]])
    expect(wrapper.emitted('clear')).toBeUndefined()
    picker.vm.$emit('update:modelValue', null)
    expect(wrapper.emitted('clear')).toEqual([[]])
  })

  it('有原圖可送出，生成參數整包向外 emit；送出中鎖定選圖與參數', async () => {
    const file = new File(['image'], 'trial.png', { type: 'image/png' })
    const wrapper = mountPanel({ selectedFile: file })
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('submit')).toEqual([[]])
    const form = wrapper.getComponent({ name: 'AdminGenerationParamsForm' })
    const params = createGenerationParams({ steps: 30 })
    form.vm.$emit('update:modelValue', params)
    expect(wrapper.emitted('update:params')).toEqual([[params]])
    expect(form.vm.$attrs.checkpoints).toHaveLength(1)
    expect(form.vm.$attrs.loras).toHaveLength(1)
    await wrapper.setProps({ isSubmitting: true })
    expect(form.attributes('disabled')).toBe('true')
    expect(wrapper.getComponent({ name: 'BaseImagePickField' }).attributes('disabled')).toBe('true')
    expect(wrapper.get('button').attributes('data-loading')).toBe('true')
  })
})
