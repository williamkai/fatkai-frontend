/**
 * exercise-library 目錄離線堆疊的唯一組裝點，見 food-library/offline/catalogStack.ts 開頭說明——
 * 兩份設定是同一個 createCatalogOfflineStack 深模組的兩個 adapter。
 */
import { createCatalogOfflineStack } from '@/offline/mirror/createCatalogOfflineStack'
import { offlineDb } from '@/offline/storage/db'
import { SystemModuleCode } from '@/core/types'
import { exerciseAPI } from '../api'
import type {
  CreateExerciseData,
  ExerciseItem,
  ExerciseSyncItem,
  UpdateExerciseData,
} from '../types'
import type {
  ExerciseCatalogMirrorRecord,
  ExerciseCatalogSyncStatus,
  OfflineExerciseInput,
} from './types'

export const exerciseCatalogStack = createCatalogOfflineStack<
  ExerciseCatalogMirrorRecord,
  OfflineExerciseInput,
  ExerciseSyncItem,
  CreateExerciseData,
  UpdateExerciseData,
  ExerciseItem,
  ExerciseCatalogSyncStatus
>({
  table: offlineDb.exerciseCatalogMirror,
  module: SystemModuleCode.EXERCISE_LIB,
  syncModuleKey: 'exerciseCatalog',
  statuses: {
    pendingCreate: 'pending_create',
    synced: 'synced',
    conflict: 'conflict',
    blocked: 'blocked',
  },
  api: {
    create: exerciseAPI.create,
    update: exerciseAPI.update,
    sync: exerciseAPI.sync,
  },
  toApiCreateData: (draft) => ({
    name: draft.name,
    part: draft.part ?? undefined,
    exercise_type: draft.exerciseType ?? undefined,
    description: draft.description ?? undefined,
    client_uuid: draft.clientUuid,
  }),
  // 推送期間又被編輯的草稿補送最新內容：欄位與 create 相同，只是沒有 client_uuid
  toApiUpdateData: (draft) => ({
    name: draft.name,
    part: draft.part ?? undefined,
    exercise_type: draft.exerciseType ?? undefined,
    description: draft.description ?? undefined,
  }),
  toMirrorRecord: (item) => ({
    clientUuid: item.client_uuid,
    serverId: item.id,
    name: item.name,
    part: item.part,
    exerciseType: item.exercise_type,
    description: item.description,
    isPublic: item.is_public,
    creatorId: item.creator_id,
    parentId: item.parent_id,
    imageUrl: item.image_url ?? null,
    updatedAt: item.updated_at,
  }),
  // 訓練依賴尚未同步的自訂動作時，動作庫同步關閉就不代為上傳（建立動作會產生公開項目，M-030）
  blockDependencyPushWhenSyncDisabled: true,
  matchesSearch: (record, keyword) =>
    record.name.toLowerCase().includes(keyword) ||
    (record.part ?? '').toLowerCase().includes(keyword) ||
    (record.exerciseType ?? '').toLowerCase().includes(keyword),
  syncErrorMessage: '動作庫同步失敗，請稍後再試',
})
