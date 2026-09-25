import type { ImageTransformRead } from '../types'

export function createJob(overrides: Partial<ImageTransformRead> = {}): ImageTransformRead {
  return {
    id: 12,
    style: 'cartoon',
    status: 'pending',
    error_message: null,
    source_url: '/v1/files/public/source.jpg',
    result_url: null,
    created_at: '2026-09-24T07:50:00Z',
    completed_at: null,
    ...overrides,
  }
}
