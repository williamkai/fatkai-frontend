import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveApiUrl } from '@/core/utils/url'
import { resolveExercisePartIcon } from '@/features/exercise-library/constants/exercisePartIcons'
import type { TraineeWorkoutSet } from '../types'

export interface TraineeExerciseGroup {
  key: string
  name: string
  part: string | null
  imageUrl: string | null
  image: string
  isImage: boolean
  sets: TraineeWorkoutSet[]
}

export function groupTraineeExercises(sets: TraineeWorkoutSet[]): TraineeExerciseGroup[] {
  const groups = new Map<string, TraineeExerciseGroup>()
  for (const set of [...sets].sort((a, b) => a.set_order - b.set_order)) {
    const name = set.exercise_name ?? '（已刪除的動作）'
    // 教練 API 不提供動作 id，以名稱＋部位分組。
    const key = JSON.stringify([name, set.exercise_part])
    const image = set.exercise_image_url
      ? resolveApiUrl(set.exercise_image_url)
      : resolveExercisePartIcon(set.exercise_part)
    const group = groups.get(key) ?? {
      key,
      name,
      part: set.exercise_part,
      imageUrl: set.exercise_image_url,
      image,
      isImage: isIconImageUrlString(image),
      sets: [],
    }
    group.sets.push(set)
    groups.set(key, group)
  }
  return [...groups.values()]
}
