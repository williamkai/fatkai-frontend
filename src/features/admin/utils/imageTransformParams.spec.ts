import { describe, expect, it } from 'vitest'
import { createGenerationParams, createModelInventory } from '../test/fixtures'
import {
  appendPromptTag,
  cloneGenerationParams,
  createDefaultGenerationParams,
  filterSd15Models,
  validateGenerationParams,
  validateStyleFields,
} from './imageTransformParams'

describe('filterSd15Models', () => {
  it('只留下指定類型的 SD 1.5 模型', () => {
    const { models } = createModelInventory()

    expect(filterSd15Models(models, 'checkpoint').map((m) => m.filename)).toEqual([
      'anything-v5.safetensors',
    ])
    expect(filterSd15Models(models, 'lora').map((m) => m.filename)).toEqual([
      'flat-color.safetensors',
    ])
  })
})

describe('appendPromptTag', () => {
  it.each([
    ['', 'flat color', 'flat color'],
    ['anime style', 'flat color', 'anime style, flat color'],
    ['anime style, flat color', 'flat color', 'anime style, flat color'],
    ['anime style,  ', 'lineart', 'anime style, lineart'],
  ])('%j + %j → %j', (prompt, tag, expected) => {
    expect(appendPromptTag(prompt, tag)).toBe(expected)
  })
})

describe('createDefaultGenerationParams', () => {
  it('預填實測建議值，主模型與 prompt 留給管理員填', () => {
    expect(createDefaultGenerationParams()).toMatchObject({
      base_model: '',
      loras: [],
      prompt: '',
      strength: 0.4,
      steps: 20,
      guidance_scale: 8,
      size: 512,
      seed: null,
      clip_skip: 2,
    })
    expect(createDefaultGenerationParams().negative_prompt).toContain('watermark')
  })
})

describe('cloneGenerationParams', () => {
  it('複製 loras，修改副本不影響原物件', () => {
    const original = createGenerationParams()
    const copy = cloneGenerationParams(original)
    const [firstLora] = copy.loras
    if (firstLora) firstLora.scale = 2

    expect(original.loras[0]?.scale).toBe(0.8)
  })
})

describe('validateGenerationParams', () => {
  it('合法參數回傳 null', () => {
    expect(validateGenerationParams(createGenerationParams())).toBeNull()
  })

  it.each([
    ['未選主模型', { base_model: '' }, '請選擇主模型'],
    ['LoRA 空白列', { loras: [{ file: '', scale: 1 }] }, '請為每個 LoRA 選擇檔案，或移除空白列'],
    [
      'LoRA 超過 5 個',
      { loras: Array.from({ length: 6 }, () => ({ file: 'a', scale: 1 })) },
      'LoRA 最多 5 個',
    ],
    ['prompt 空白', { prompt: '   ' }, 'Prompt 需為 1～1000 字'],
    ['strength 為 0', { strength: 0 }, '轉換強度需大於 0 且不超過 1'],
    ['steps 非整數', { steps: 2.5 }, '步數需為 1～100 的整數'],
    ['size 不是 8 的倍數', { size: 500 }, '輸出尺寸需為 256～1024 且為 8 的倍數'],
  ])('%s', (_, overrides, expected) => {
    expect(validateGenerationParams(createGenerationParams(overrides))).toBe(expected)
  })
})

describe('validateStyleFields', () => {
  const valid = { code: 'watercolor', name: '水彩', description: '', sort_order: 0 }

  it('新增時檢查代碼格式，編輯時略過', () => {
    expect(validateStyleFields(valid, true)).toBeNull()
    expect(validateStyleFields({ ...valid, code: 'Water-Color' }, true)).toContain('代碼')
    expect(validateStyleFields({ ...valid, code: 'Water-Color' }, false)).toBeNull()
  })

  it('名稱不可空白、排序需在範圍內', () => {
    expect(validateStyleFields({ ...valid, name: ' ' }, true)).toBe('名稱需為 1～50 字')
    expect(validateStyleFields({ ...valid, sort_order: 10000 }, true)).toBe(
      '排序需為 0～9999 的整數',
    )
  })
})
