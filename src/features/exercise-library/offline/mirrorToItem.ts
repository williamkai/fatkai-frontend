/**
 * ExerciseCatalogMirrorRecord → ExerciseItem（跟 API 回傳同形狀，供健身紀錄選動作抽屜在
 * shouldUseLocalMirror 模式下直接沿用既有的 ExerciseItem 顯示/傳遞邏輯）。
 */
import { localIdFromClientUuid } from '@/offline/storage/localId'
import type { ExerciseCatalogMirrorRecord } from './types'
import type { ExerciseItem } from '../types'

export function mirrorToExerciseItem(record: ExerciseCatalogMirrorRecord): ExerciseItem {
  return {
    id: localIdFromClientUuid(record.clientUuid),
    client_uuid: record.clientUuid,
    name: record.name,
    part: record.part,
    exercise_type: record.exerciseType,
    description: record.description,
    image_url: record.imageUrl,
    is_public: record.isPublic,
    creator_id: record.creatorId,
    parent_id: record.parentId,
    updated_at: record.updatedAt,
  }
}
