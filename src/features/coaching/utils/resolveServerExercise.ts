import { resolveOnlineExerciseId } from '@/features/exercise-library/offline/pushQueue'
import type { ExerciseItem } from '@/features/exercise-library/types'
import { resolvePublicExerciseId } from './trainingContent'

export type ServerExerciseResult = { status: 'ok'; exercise: ExerciseItem } | { status: 'unsynced' }

/**
 * 課表只接受伺服器端的 Public Exercise id（正整數）。PWA 讀本機鏡像時，動作的 id 是
 * 由 clientUuid 合成的負數，直接送出後端會回 422；這裡先換成真正的伺服器 id。
 * 私人動作（無公開來源）原樣回傳，由 addExerciseToContent 提示；尚未同步到伺服器的動作回 unsynced。
 */
export async function resolveServerExercise(exercise: ExerciseItem): Promise<ServerExerciseResult> {
  const publicId = resolvePublicExerciseId(exercise)
  if (publicId === null) return { status: 'ok', exercise }
  const serverId = await resolveOnlineExerciseId(publicId)
  if (serverId === null) return { status: 'unsynced' }
  return { status: 'ok', exercise: { ...exercise, id: serverId, is_public: true } }
}
