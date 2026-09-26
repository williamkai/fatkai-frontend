import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createGenerationParams, createModelInventory } from '../test/fixtures'
import type { GenerationParams } from '../types'
import { filterSd15Models } from '../utils/imageTransformParams'
import AdminGenerationParamsForm from './AdminGenerationParamsForm.vue'
import { ElButtonStub, SlotStub } from '../test/componentStubs'

const { models } = createModelInventory()

function mountForm(modelValue: GenerationParams) {
  return mount(AdminGenerationParamsForm, {
    props: {
      modelValue,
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
        ElOption: true,
        ElSelect: true,
        IEpDelete: true,
        IEpPlus: true,
      },
    },
  })
}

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
})
