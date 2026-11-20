import { localIdFromClientUuid } from '@/offline/storage/localId'
import type { FinanceCategoryMirrorRecord } from './types'

/** 依互斥的 parentServerId／parentClientUuid 反查父分類本身；尚未同步到本機時回傳 undefined。 */
export function findParentRecord(
  record: FinanceCategoryMirrorRecord,
  allRecords: FinanceCategoryMirrorRecord[],
): FinanceCategoryMirrorRecord | undefined {
  if (record.parentClientUuid) {
    return allRecords.find((candidate) => candidate.clientUuid === record.parentClientUuid)
  }
  if (record.parentServerId != null) {
    return allRecords.find((candidate) => candidate.serverId === record.parentServerId)
  }
  return undefined
}

/**
 * 篩選交易時展開分類：回傳該分類本身加上所有直接子分類的畫面 id（本機合成 id）。
 * 比照後端 build_budget_category_rollup_ids；分類只有兩層，沒有子分類時只回傳自己。
 */
export function expandCategoryLocalIds(
  localId: number,
  allRecords: FinanceCategoryMirrorRecord[],
): Set<number> {
  const ids = new Set<number>([localId])
  for (const record of allRecords) {
    const parent = findParentRecord(record, allRecords)
    if (parent && localIdFromClientUuid(parent.clientUuid) === localId) {
      ids.add(localIdFromClientUuid(record.clientUuid))
    }
  }
  return ids
}
