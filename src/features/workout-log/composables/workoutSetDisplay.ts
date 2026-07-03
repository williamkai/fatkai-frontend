import type { WorkoutSetItem } from '../types'

/** 單組動作顯示文字（例如「45kg × 10 @RPE 8」） */
export function formatWorkoutSetLine(set: WorkoutSetItem): string {
  const weightStr = Number.isInteger(set.weight) ? String(set.weight) : String(set.weight)
  const rpeStr = set.rpe != null ? ` @RPE ${set.rpe}` : ''
  return `${weightStr}kg × ${set.reps}${rpeStr}`
}

export interface WorkoutExerciseGroup {
  exerciseId: number
  name: string
  part: string | null
  sets: WorkoutSetItem[]
}

/** 依 exercise_id 分組並保持 set_order 排序 */
export function groupSetsByExercise(sets: WorkoutSetItem[]): WorkoutExerciseGroup[] {
  const sorted = [...sets].sort((a, b) => {
    const orderA = a.set_order ?? a.id
    const orderB = b.set_order ?? b.id
    return orderA - orderB
  })

  const groups = new Map<number, WorkoutExerciseGroup>()
  for (const set of sorted) {
    if (!groups.has(set.exercise_id)) {
      groups.set(set.exercise_id, {
        exerciseId: set.exercise_id,
        name: set.exercise_name ?? '未知動作',
        part: set.exercise_part,
        sets: [],
      })
    }
    groups.get(set.exercise_id)!.sets.push(set)
  }
  return Array.from(groups.values())
}
