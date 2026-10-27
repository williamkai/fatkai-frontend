import { enableAutoUnmount, mount } from '@vue/test-utils'
import type { ComponentPublicInstance } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { createGenerationParams, createModelInventory } from '../test/fixtures'
import type { GenerationParams } from '../types'
import { filterSd15Models } from '../utils/imageTransformParams'
import AdminGenerationParamsForm from './AdminGenerationParamsForm.vue'
import { ElButtonStub, SlotStub } from '../test/componentStubs'

const { models } = createModelInventory()

function mountForm(modelValue: GenerationParams, disabled = false): ReturnType<typeof mount> {
  return mount(AdminGenerationParamsForm, {
    props: {
      modelValue,
      disabled,
      checkpoints: filterSd15Models(models, 'checkpoint'),
      loras: filterSd15Models(models, 'lora'),
    },
    global: {
      stubs: {
        ElAlert: { props: ['title'], template: '<div class="el-alert-stub">{{ title }}</div>' },
        ElButton: ElButtonStub,
        ElCollapse: SlotStub,
        ElCollapseItem: SlotStub,
        ElFormItem: SlotStub,
        ElIcon: true,
        ElInput: true,
        ElInputNumber: true,
        ElOption: { ...SlotStub, name: 'ElOption' },
        ElSelect: { ...SlotStub, name: 'ElSelect' },
        IEpDelete: true,
        IEpPlus: true,
      },
    },
  })
}

enableAutoUnmount(afterEach)

function lastEmitted(wrapper: ReturnType<typeof mountForm>): GenerationParams | undefined {
  const events = wrapper.emitted('update:modelValue') as GenerationParams[][] | undefined
  return events?.[events.length - 1]?.[0]
}

describe('AdminGenerationParamsForm', () => {
  it('點選 LoRA 建議標籤會把標籤加到 prompt', async () => {
    const wrapper = mountForm(createGenerationParams({ prompt: 'anime style' }))

    await wrapper.get('button[title="加入 Prompt：flat color"]').trigger('click')

    expect(lastEmitted(wrapper)?.prompt).toBe('anime style, flat color')
  })

  it('新增與移除 LoRA 列，整包 emit 新參數', async () => {
    const wrapper = mountForm(createGenerationParams())
    const addButton = wrapper.findAll('button').find((b) => b.text().includes('新增 LoRA'))

    await addButton?.trigger('click')
    expect(lastEmitted(wrapper)?.loras).toEqual([
      { file: 'flat-color.safetensors', scale: 0.8 },
      { file: '', scale: 0.8 },
    ])

    await wrapper.get('button[aria-label="移除 LoRA 1"]').trigger('click')
    expect(lastEmitted(wrapper)?.loras).toEqual([])
  })

  it('選了 LoRA 但 Prompt 沒有觸發詞時提醒，加入後提醒消失且標籤標示已加入', async () => {
    const lora = { file: 'flat-color.safetensors', scale: 0.8 }
    const withoutTag = mountForm(createGenerationParams({ prompt: 'anime style', loras: [lora] }))
    const withTag = mountForm(
      createGenerationParams({ prompt: 'anime, flat color', loras: [lora] }),
    )

    expect(withoutTag.text()).toContain('Prompt 還沒有加入 LoRA 的觸發詞')
    expect(withTag.text()).not.toContain('Prompt 還沒有加入 LoRA 的觸發詞')
    expect(withTag.get('button[title="已在 Prompt 中"]').attributes('disabled')).toBeDefined()
  })

  it('強度快速選項與恢復建議值只更新對應欄位', async () => {
    const wrapper = mountForm(
      createGenerationParams({ strength: 0.6, steps: 50, size: 768, seed: 7, clip_skip: 1 }),
    )

    await wrapper
      .findAll('button')
      .find((b) => b.text().startsWith('強烈'))
      ?.trigger('click')
    expect(lastEmitted(wrapper)?.strength).toBe(0.5)

    await wrapper
      .findAll('button')
      .find((b) => b.text() === '恢復建議值')
      ?.trigger('click')
    expect(lastEmitted(wrapper)).toMatchObject({
      strength: 0.6,
      steps: 20,
      guidance_scale: 8,
      size: 512,
      seed: null,
      clip_skip: 2,
      scheduler: 'dpmpp_2m_karras',
    })
  })

  it('LoRA 已達 5 個時停用新增', () => {
    const loras = Array.from({ length: 5 }, () => ({ file: 'flat-color.safetensors', scale: 1 }))
    const wrapper = mountForm(createGenerationParams({ loras }))
    const addButton = wrapper.findAll('button').find((b) => b.text().includes('新增 LoRA'))

    expect(addButton?.attributes('disabled')).toBeDefined()
  })

  it('主模型、提示詞與取樣器更新整包參數，保留其他欄位與原始 props', () => {
    const original = createGenerationParams()
    const wrapper = mountForm(original)
    const selects = wrapper.findAllComponents({ name: 'ElSelect' })
    const inputs = wrapper.findAllComponents({ name: 'ElInput' })
    selects[0]!.vm.$emit('update:modelValue', 'other.safetensors')
    expect(lastEmitted(wrapper)).toEqual({ ...original, base_model: 'other.safetensors' })
    inputs[0]!.vm.$emit('update:modelValue', 'new prompt')
    expect(lastEmitted(wrapper)).toEqual({ ...original, prompt: 'new prompt' })
    inputs[1]!.vm.$emit('update:modelValue', 'new negative')
    expect(lastEmitted(wrapper)).toEqual({ ...original, negative_prompt: 'new negative' })
    selects[2]!.vm.$emit('update:modelValue', 'euler_a')
    expect(lastEmitted(wrapper)).toEqual({ ...original, scheduler: 'euler_a' })
    expect(original).toEqual(createGenerationParams())
    expect(wrapper.text()).toContain('2033 MB')
  })

  it('編輯指定 LoRA 檔名與權重只改該列，未知檔名沒有觸發詞提示', () => {
    const original = createGenerationParams({
      loras: [
        { file: 'missing.safetensors', scale: 0.2 },
        { file: 'flat-color.safetensors', scale: 0.8 },
      ],
    })
    const wrapper = mountForm(original)
    wrapper
      .getComponent<ComponentPublicInstance>('[aria-label="LoRA 2 檔案"]')
      .vm.$emit('update:modelValue', 'new.safetensors')
    expect(lastEmitted(wrapper)?.loras).toEqual([
      original.loras[0],
      { file: 'new.safetensors', scale: 0.8 },
    ])
    wrapper
      .getComponent<ComponentPublicInstance>('[aria-label="LoRA 2 權重"]')
      .vm.$emit('update:modelValue', 1.2)
    expect(lastEmitted(wrapper)?.loras).toEqual([
      original.loras[0],
      { file: 'flat-color.safetensors', scale: 1.2 },
    ])
    wrapper
      .getComponent<ComponentPublicInstance>('[aria-label="LoRA 2 權重"]')
      .vm.$emit('update:modelValue', undefined)
    expect(lastEmitted(wrapper)?.loras).toEqual(original.loras)
    expect(original.loras[1]?.scale).toBe(0.8)
    expect(wrapper.findAll('button[title^="加入 Prompt"]').length).toBe(2)
  })

  it.each([
    ['strength', 1, 0.4],
    ['steps', 2, 30],
    ['guidance_scale', 3, 9],
    ['size', 4, 768],
  ] as const)('必填數字 %s 支援更新，清空時沿用原值', (field, index, nextValue) => {
    const original = createGenerationParams()
    const wrapper = mountForm(original)
    const control = wrapper.findAllComponents({ name: 'ElInputNumber' })[index]!
    control.vm.$emit('update:modelValue', nextValue)
    expect(lastEmitted(wrapper)).toEqual({ ...original, [field]: nextValue })
    control.vm.$emit('update:modelValue', null)
    expect(lastEmitted(wrapper)).toEqual(original)
  })

  it.each([
    ['seed', 5, 0],
    ['clip_skip', 6, 2],
  ] as const)('選填數字 %s 接受有效數值與清空為 null', (field, index, nextValue) => {
    const original = createGenerationParams({ seed: null, clip_skip: null })
    const wrapper = mountForm(original)
    const control = wrapper.findAllComponents({ name: 'ElInputNumber' })[index]!
    control.vm.$emit('update:modelValue', nextValue)
    expect(lastEmitted(wrapper)).toEqual({ ...original, [field]: nextValue })
    control.vm.$emit('update:modelValue', undefined)
    expect(lastEmitted(wrapper)).toEqual({ ...original, [field]: null })
  })

  it('disabled 鎖定所有參數、LoRA 操作與觸發詞，不發出更新', async () => {
    const wrapper = mountForm(createGenerationParams(), true)
    for (const control of wrapper.findAllComponents({ name: 'ElSelect' })) {
      expect(control.attributes('disabled')).toBe('true')
    }
    for (const control of wrapper.findAllComponents({ name: 'ElInputNumber' })) {
      expect(control.attributes('disabled')).toBe('true')
    }
    for (const control of wrapper.findAll('button')) {
      expect(control.attributes('disabled')).toBeDefined()
      await control.trigger('click')
    }
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })
})
