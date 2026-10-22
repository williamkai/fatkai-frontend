import type { BodyMetricMirrorRecord } from './types'

/**
 * 本機鏡像 → 每日一筆（依日期升冪）。後端有 `uq_body_metric_user_date`，每日只有一筆。
 * - 排除待同步刪除（使用者已刪掉）。
 * - 同日多列（離線補登撞到伺服器已有紀錄，推送 409 變 conflict）：優先取已在伺服器的列
 *   （serverId 非 null），再比 localRevision 取較新者，與線上看到的一致。
 * 體重趨勢、熱量平衡洞察、飲食紀錄儀表板的體態快照共用這條規則。
 */
export function dedupeBodyMetricByDate(
  records: BodyMetricMirrorRecord[],
): BodyMetricMirrorRecord[] {
  const chosen = new Map<string, BodyMetricMirrorRecord>()
  for (const record of records) {
    if (record.syncStatus === 'pending_delete') continue
    const existing = chosen.get(record.recordDate)
    if (!existing || isPreferred(record, existing)) chosen.set(record.recordDate, record)
  }
  return [...chosen.values()].sort((a, b) => a.recordDate.localeCompare(b.recordDate))
}

function isPreferred(candidate: BodyMetricMirrorRecord, existing: BodyMetricMirrorRecord): boolean {
  const candidateOnServer = candidate.serverId !== null
  const existingOnServer = existing.serverId !== null
  if (candidateOnServer !== existingOnServer) return candidateOnServer
  return (candidate.localRevision ?? 0) > (existing.localRevision ?? 0)
}
