import type { ExerciseItem } from '@/features/exercise-library/types'
import { WORKOUT_SETS_MAX_PER_SESSION } from '@/features/workout-log/constants'
import { CatalogSyncDisabledError } from '@/offline/mirror/catalogSyncDisabledError'
import { isServerUnreachable } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import type { EditableContent } from '../types'
import { addExerciseToContent } from '../utils/trainingContent'
import { resolveServerExercise } from '../utils/resolveServerExercise'

export interface UseAddTrainingExerciseReturn {
  /** 把動作加入課表內容；回傳是否成功加入（失敗時已顯示原因） */
  addExercise: (content: EditableContent, exercise: ExerciseItem) => Promise<boolean>
}

/**
 * 課表加入動作的業務流程：先把本機鏡像動作換成伺服器 Public id，再檢查私人動作與組數上限。
 * 解析失敗（動作庫同步關閉、連不上伺服器等）一律在此回饋，元件只看成功與否。
 */
export function useAddTrainingExercise(): UseAddTrainingExerciseReturn {
  async function addExercise(content: EditableContent, exercise: ExerciseItem): Promise<boolean> {
    try {
      const resolved = await resolveServerExercise(exercise)
      if (resolved.status === 'unsynced') {
        ElMessage.warning('這個動作尚未同步到伺服器，請連線並同步後再加入課表')
        return false
      }
      const result = addExerciseToContent(content, resolved.exercise)
      if (result === 'private') {
        ElMessage.warning('這是私人動作，課表只能使用公開動作')
        return false
      }
      if (result === 'full') {
        ElMessage.warning(`課表最多 ${WORKOUT_SETS_MAX_PER_SESSION} 組`)
        return false
      }
      return true
    } catch (error: unknown) {
      if (error instanceof CatalogSyncDisabledError) {
        ElMessage.warning(
          `動作「${error.itemName}」尚未同步到伺服器，動作庫同步已關閉；請開啟動作庫同步後再加入課表`,
        )
      } else if (isServerUnreachable(error)) {
        ElMessage.warning('目前連不上伺服器，無法確認動作，請恢復連線後再加入課表')
      } else {
        showComposableApiErrorToast(error, '加入動作失敗')
      }
      return false
    }
  }

  return { addExercise }
}
