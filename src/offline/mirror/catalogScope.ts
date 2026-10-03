export type CatalogScope = 'mine' | 'all' | 'smart' | 'public' | 'unused_public'

export interface CatalogScopeRecord {
  clientUuid: string
  isPublic: boolean
  creatorId: number | null
  parentId: number | null
  serverId: number | null
}

export function resolveCatalogScopeClientUuids<TRecord extends CatalogScopeRecord>(
  records: readonly TRecord[],
  scope: CatalogScope | undefined,
  currentUserId: number | undefined,
  /** 本機紀錄（飲食）已引用過的伺服器 id；只有 unused_public 會用到 */
  usedServerIds: ReadonlySet<number> = new Set(),
): Set<string> {
  // 未同步（serverId 為 null）的本機草稿 creatorId 也是 null，一律屬我；已同步且 creatorId 為 null 的
  // 公開項目是系統內建或原建立者已刪除，後端不算 mine，要留在公開集合（L-075）
  const isMineLocally = (record: CatalogScopeRecord): boolean =>
    !record.isPublic || (record.creatorId === null && record.serverId === null)
  const mineRecords = records.filter(isMineLocally)
  const forkedFromServerIds = new Set(
    mineRecords.map((record) => record.parentId).filter((id): id is number => id !== null),
  )
  const notYetForkedByMe = (record: CatalogScopeRecord): boolean =>
    record.serverId === null || !forkedFromServerIds.has(record.serverId)

  if (scope === 'mine') {
    const myPublicNotForked = records.filter(
      (record) => record.isPublic && record.creatorId === currentUserId && notYetForkedByMe(record),
    )
    return new Set([...mineRecords, ...myPublicNotForked].map((record) => record.clientUuid))
  }

  if (scope === 'public') {
    return new Set(records.filter((record) => record.isPublic).map((record) => record.clientUuid))
  }

  // 對齊後端 unused_public：公開、我沒 Fork 過、我的紀錄也沒直接引用過
  if (scope === 'unused_public') {
    return new Set(
      records
        .filter(
          (record) =>
            record.isPublic &&
            !isMineLocally(record) &&
            notYetForkedByMe(record) &&
            (record.serverId === null || !usedServerIds.has(record.serverId)),
        )
        .map((record) => record.clientUuid),
    )
  }

  if (scope === 'all') {
    const publicRecords = records.filter((record) => record.isPublic)
    return new Set([...publicRecords, ...mineRecords].map((record) => record.clientUuid))
  }

  const notForkedPublicRecords = records.filter(
    (record) => record.isPublic && !isMineLocally(record) && notYetForkedByMe(record),
  )
  return new Set([...mineRecords, ...notForkedPublicRecords].map((record) => record.clientUuid))
}
