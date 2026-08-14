/**
 * 「拿 clientUuid → 查有沒有 serverId → 沒有就先推送一次」這段兩階段解析，在
 * `createCatalogOfflineStack.ts`（食物庫／動作庫目錄）與 `features/finance/offline/pushQueue.ts`
 * （帳戶／分類）各自手刻過一份、逐行相同。這裡只抽這一小段共用的最底層原語，不強行把兩邊的
 * push queue 整個收成同一個深模組——目錄堆疊是「建立即分支」語意，finance 帳戶/分類是
 * Local-Only 全 CRUD（含 pending_update/pending_delete），語意不同，硬套會增加間接層而不減少
 * 真實複雜度。
 */
export async function resolveServerIdByClientUuid<T extends { serverId: number | null }>(
  clientUuid: string,
  getByClientUuid: (clientUuid: string) => Promise<T | undefined>,
  pushDraft: (draft: T) => Promise<'ok' | 'skip' | 'network-down'>,
): Promise<number | null> {
  const record = await getByClientUuid(clientUuid)
  if (!record) return null
  if (record.serverId != null) return record.serverId

  const outcome = await pushDraft(record)
  if (outcome !== 'ok') return null

  const updated = await getByClientUuid(clientUuid)
  return updated?.serverId ?? null
}
