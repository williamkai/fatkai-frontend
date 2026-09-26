import type { ImageTransformOptions, ImageTransformRead, ImageTransformStyleOption } from '../types'

export function createJob(overrides: Partial<ImageTransformRead> = {}): ImageTransformRead {
  return {
    id: 12,
    style: { id: 1, code: 'cartoon', name: '動畫風格' },
    is_trial: false,
    params: { strength: 0.5, steps: 25, guidance_scale: 7.5, seed: 123456 },
    status: 'pending',
    error_message: null,
    source_url: '/v1/files/public/source.jpg',
    result_url: null,
    created_at: '2026-09-24T07:50:00Z',
    completed_at: null,
    ...overrides,
  }
}

export function createStyleOption(
  overrides: Partial<ImageTransformStyleOption> = {},
): ImageTransformStyleOption {
  return {
    id: 1,
    code: 'cartoon',
    name: '動畫風格',
    description: '日系動畫的平塗色塊與乾淨線條',
    defaults: { strength: 0.5, steps: 25, guidance_scale: 7.5, seed: null },
    ...overrides,
  }
}

export function createOptions(
  overrides: Partial<ImageTransformOptions> = {},
): ImageTransformOptions {
  return {
    styles: [
      createStyleOption(),
      createStyleOption({
        id: 2,
        code: 'illustration',
        name: '插畫風格',
        description: '暖色調、深色輪廓的精緻插畫',
        defaults: { strength: 0.6, steps: 30, guidance_scale: 8, seed: 42 },
      }),
    ],
    limits: {
      strength: { min: 0.2, max: 0.8, step: 0.05 },
      steps: { min: 10, max: 40, step: 1 },
      guidance_scale: { min: 3, max: 12, step: 0.5 },
      seed: { min: 0, max: 4294967295, step: 1 },
    },
    ...overrides,
  }
}
