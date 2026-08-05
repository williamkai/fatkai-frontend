import type { ApiResponse, PaginatedData } from '@/core/types'
import type { CreateExerciseData, ExerciseItem } from '../types'

export function createExercise(overrides: Partial<ExerciseItem> = {}): ExerciseItem {
  return {
    id: 1,
    client_uuid: 'exercise-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    name: '平板槓鈴臥推',
    part: '胸',
    exercise_type: '槓鈴',
    description: '保持肩胛後收',
    image_url: null,
    is_public: true,
    creator_id: 7,
    parent_id: null,
    ...overrides,
  }
}

export function createExerciseData(
  overrides: Partial<CreateExerciseData> = {},
): CreateExerciseData {
  return {
    name: '平板槓鈴臥推',
    part: '胸',
    exercise_type: '槓鈴',
    description: '保持肩胛後收',
    ...overrides,
  }
}

export function createExerciseListResponse(
  items: ExerciseItem[],
): ApiResponse<PaginatedData<ExerciseItem>> {
  return {
    result: true,
    data: {
      items,
      total: items.length,
      page: 1,
      per_page: 12,
      total_pages: 1,
    },
  }
}
