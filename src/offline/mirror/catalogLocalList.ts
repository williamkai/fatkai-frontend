/**
 * 目錄型資源（食物庫／動作庫）本機鏡像清單的排序，與後端 `app/shared/catalog_search.py` 的 `apply_order`
 * 維持同一套規則：我的優先 → 關鍵字相關度 → sort_by → updated_at DESC → id。
 * 食物庫頁、動作庫頁、飲食紀錄新增框、訓練動作挑選共用，避免各自抄一份而行為分歧。
 */
import type { CatalogScope, CatalogScopeRecord } from './catalogScope'

export interface CatalogLocalSortItem {
  client_uuid: string
  name: string
  updated_at?: string | null
}

export interface CatalogLocalSortOptions<TItem> {
  /** clientUuid → 本機鏡像 record，用來判斷「是不是我的」與取伺服器 id 當最後的穩定排序 */
  recordByClientUuid: ReadonlyMap<string, CatalogScopeRecord>
  currentUserId: number | undefined
  scope: CatalogScope | undefined
  order: 'asc' | 'desc' | undefined
  /** 未帶視為 true；smart 僅優先私人 Fork／未同步草稿，public／unused_public 範圍無效 */
  mineFirst: boolean | undefined
  /** feature 自己支援的排序欄位比較函式（升冪）；null 代表走 updated_at */
  compare: ((a: TItem, b: TItem) => number) | null
  /** 是否為預設的「最近更新」排序，只有這時才套用關鍵字相關度 */
  isDefaultSort: boolean
  /** 這批資料是用哪個關鍵字查出來的；空字串或 enableRelevance 為 false 時不套用相關度 */
  loadedKeyword: string
  enableRelevance: boolean
}

/** 私人項目只有本人看得到，一律算我的（與 catalogScope 的 isMineLocally 一致，不依賴可能尚未就緒的
 *  使用者 id）；公開項目看 creatorId。未同步草稿 creatorId 為 null 且屬我；已同步且 creatorId 為 null
 *  是系統內建或原建立者已刪，不算我的 */
export function isMineRecord(
  record: CatalogScopeRecord | undefined,
  currentUserId: number | undefined,
): boolean {
  if (!record) return false
  if (!record.isPublic) return true
  return (
    (currentUserId !== undefined && record.creatorId === currentUserId) ||
    (record.creatorId === null && record.serverId === null)
  )
}

/** 名稱完全符合(0) < 開頭符合(1) < 包含(2) < 其他欄位才符合(3) */
export function keywordRank(name: string, keyword: string): number {
  const lowered = name.toLowerCase()
  if (lowered === keyword) return 0
  if (lowered.startsWith(keyword)) return 1
  return lowered.includes(keyword) ? 2 : 3
}

export function sortCatalogLocalList<TItem extends CatalogLocalSortItem>(
  list: readonly TItem[],
  options: CatalogLocalSortOptions<TItem>,
): TItem[] {
  const direction = options.order === 'asc' ? 1 : -1
  const mineFirst =
    options.mineFirst !== false && options.scope !== 'public' && options.scope !== 'unused_public'
  const keyword = options.loadedKeyword.trim().toLowerCase()
  const useRelevance = options.enableRelevance && options.isDefaultSort && keyword !== ''

  // SMART 只分私人／草稿與公開兩組；ALL／MINE 保留建立者優先與 NULL 排最後。
  const mineTier = (item: TItem): number => {
    const record = options.recordByClientUuid.get(item.client_uuid)
    if (options.scope === 'smart') {
      // 未同步草稿代表待建立的私人 Fork；已同步 Public 不因建立者而提前。
      const isPrivateOrDraft =
        record !== undefined &&
        (!record.isPublic || (record.creatorId === null && record.serverId === null))
      return isPrivateOrDraft ? 1 : 0
    }
    if (isMineRecord(record, options.currentUserId)) return 2
    return record?.creatorId === null ? 0 : 1
  }
  // updated_at 可能因為是舊資料而缺值，當最舊（空字串）處理
  const updatedAt = (item: TItem): string => item.updated_at || ''
  const compareUpdatedAt = (a: TItem, b: TItem): number => {
    const av = updatedAt(a)
    const bv = updatedAt(b)
    if (av === bv) return 0
    return av > bv ? 1 : -1
  }
  const serverId = (item: TItem): number =>
    options.recordByClientUuid.get(item.client_uuid)?.serverId ?? 0

  return [...list].sort((a, b) => {
    if (mineFirst) {
      const diff = mineTier(b) - mineTier(a)
      if (diff !== 0) return diff
    }
    if (useRelevance) {
      const diff = keywordRank(a.name, keyword) - keywordRank(b.name, keyword)
      if (diff !== 0) return diff
    }
    const primary = options.compare
      ? options.compare(a, b) * direction
      : compareUpdatedAt(a, b) * direction
    if (primary !== 0) return primary
    if (options.compare) {
      const byUpdated = compareUpdatedAt(b, a)
      if (byUpdated !== 0) return byUpdated
    }
    return (serverId(a) - serverId(b)) * direction
  })
}
