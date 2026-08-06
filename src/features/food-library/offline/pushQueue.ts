/**
 * 純函式版的 push queue 邏輯（不依賴 Vue reactivity），供 `useFoodCatalogSync` 這個 composable
 * 使用，也直接供 DietLog 離線建立案例 B（手打自訂食物尚未推送）呼叫 `resolveFoodServerId` 解析
 * server id，不需要另外掛載一個 composable 實例。
 */
import { AppError } from '@/core/http/errors'

import { foodItemAPI } from '../api'
import { getByClientUuid, listPending, markSynced, setStatus } from './mirrorRepository'
import type { FoodCatalogMirrorRecord } from './types'

export type FoodPushOutcome = 'ok' | 'skip' | 'network-down'

export async function pushFoodDraft(draft: FoodCatalogMirrorRecord): Promise<FoodPushOutcome> {
  if (draft.syncStatus !== 'pending_create') return 'skip'
  try {
    const res = await foodItemAPI.create({
      name: draft.name,
      brand: draft.brand ?? undefined,
      description: draft.description ?? undefined,
      serving_amount: draft.servingAmount,
      serving_unit: draft.servingUnit,
      total_servings: draft.totalServings,
      calories: draft.calories,
      protein: draft.protein,
      fat: draft.fat,
      carbohydrates: draft.carbohydrates,
      saturated_fat: draft.saturatedFat,
      trans_fat: draft.transFat,
      sugar: draft.sugar,
      fiber: draft.fiber,
      sodium: draft.sodium,
      client_uuid: draft.clientUuid,
    })
    if (!res.result || !res.data) return 'skip'
    await markSynced(draft.clientUuid, {
      serverId: res.data.id,
      isPublic: res.data.is_public,
      parentId: res.data.parent_id,
      updatedAt: res.data.updated_at,
    })
    return 'ok'
  } catch (error) {
    if (error instanceof AppError && error.status === 0) return 'network-down'
    if (error instanceof AppError && error.status === 403) {
      await setStatus(draft.clientUuid, 'blocked')
      return 'skip'
    }
    // 建立即分支上線後，同名同品牌的手打食物會改成自動 fork，正常情況不會再收到 409；
    // 保留這個分支給真正意外的衝突（例如伺服器端另有其他唯一性規則）。
    if (error instanceof AppError && error.status === 409) {
      await setStatus(draft.clientUuid, 'conflict')
      return 'skip'
    }
    throw error
  }
}

/**
 * 確保某筆本地食物已經有 serverId：已經有（synced，或案例 A 直接引用的公開/私人食物）就直接
 * 回傳；還沒有（案例 B、尚未推送的自訂食物）就立刻同步推送一次，成功才回傳新 id。
 * 供 DietLog 離線建立時解析 `food_item_id`。
 */
export async function resolveFoodServerId(clientUuid: string): Promise<number | null> {
  const record = await getByClientUuid(clientUuid)
  if (!record) return null
  if (record.serverId != null) return record.serverId

  const outcome = await pushFoodDraft(record)
  if (outcome !== 'ok') return null

  const updated = await getByClientUuid(clientUuid)
  return updated?.serverId ?? null
}

/** 依序推送所有待送出的自訂食物；遇到斷線就整批中止，其餘留給下次 syncNow 重試 */
export async function pushAllPendingFood(): Promise<void> {
  const pending = await listPending()
  for (const draft of pending) {
    const outcome = await pushFoodDraft(draft)
    if (outcome === 'network-down') break
  }
}
