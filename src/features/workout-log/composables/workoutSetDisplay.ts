import type { WorkoutSetItem } from '../types'
import { resolveApiUrl } from '@/core/utils/url'
import { resolveExercisePartIcon } from '@/features/exercise-library/constants/exercisePartIcons'

/** 單組動作顯示文字（例如「45kg × 10 @RPE 8」）；只用到 weight/reps/rpe，型別放寬供健身儀表板本地計算重用 */
export function formatWorkoutSetLine(set: Pick<WorkoutSetItem, 'weight' | 'reps' | 'rpe'>): string {
  const rpeStr = set.rpe != null ? ` @RPE ${set.rpe}` : ''
  return `${set.weight}kg × ${set.reps}${rpeStr}`
}

export interface WorkoutExerciseGroup {
  exerciseId: number
  name: string
  part: string | null
  imageUrl: string | null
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
        imageUrl: set.exercise_image_url ?? null,
        sets: [],
      })
    }
    const group = groups.get(set.exercise_id)!
    if (!group.imageUrl && set.exercise_image_url) group.imageUrl = set.exercise_image_url
    group.sets.push(set)
  }
  return Array.from(groups.values())
}

/** 原圖網址只做解析，不額外呼叫 API；離線／舊紀錄沒有圖片時使用本地部位圖示。 */
export function getWorkoutExerciseIcon(group: WorkoutExerciseGroup): string {
  return group.imageUrl ? resolveApiUrl(group.imageUrl) : resolveExercisePartIcon(group.part)
}
