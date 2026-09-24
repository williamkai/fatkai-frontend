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
