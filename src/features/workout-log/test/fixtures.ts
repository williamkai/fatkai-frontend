import type { ExerciseOption, WorkoutLogItem, WorkoutSetItem } from '../types'
import type { ExerciseItem } from '@/features/exercise-library/types'

export function createWorkoutSet(overrides: Partial<WorkoutSetItem> = {}): WorkoutSetItem {
  return {
    exercise_id: 10,
    exercise_name: '深蹲',
    exercise_part: '腿部',
    id: 1,
    reps: 8,
    rest_seconds: 90,
    rpe: 8,
    session_id: 100,
    set_order: 1,
    weight: 80,
    ...overrides,
  }
}

export function createWorkoutLog(overrides: Partial<WorkoutLogItem> = {}): WorkoutLogItem {
  return {
    duration_minutes: 60,
    end_time: '2026-07-25T03:00:00Z',
    id: 100,
    note: '穩定完成',
    sets: [createWorkoutSet()],
    start_time: '2026-07-25T02:00:00Z',
    title: '腿部訓練',
    total_volume: 5120,
    user_id: 1,
    ...overrides,
  }
}

export function createExerciseOption(overrides: Partial<ExerciseOption> = {}): ExerciseOption {
  return {
    exercise_type: 'weight',
    id: 10,
    name: '深蹲',
    part: '腿部',
    ...overrides,
  }
}

export function createExerciseItem(overrides: Partial<ExerciseItem> = {}): ExerciseItem {
  return {
    created_at: '2026-07-25T00:00:00Z',
    creator_id: null,
    description: null,
    exercise_type: '槓鈴',
    id: 10,
    image_url: null,
    is_public: true,
    name: '深蹲',
    parent_id: null,
    part: '腿',
    updated_at: '2026-07-25T00:00:00Z',
    ...overrides,
  }
}
