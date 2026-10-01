/**
 * 線上直送（不經本機草稿）更新已在本機鏡像裡的列時，回應可能比使用者後續的操作晚到：
 * 請求 A 在途中使用者又送了請求 B、或把這一列刪除，A 的延遲回應不能把較新的狀態蓋掉、也不能讓已刪除的列復活
 * （M-013、M-014）。做法是請求送出前先向鏡像表領一個「版本憑證」，回應回來時只在憑證仍是最新時才寫回。
 * 版本機制本身見 offline/mirror/mirrorRevision.ts 與 createMirrorTableHelpers.ts。
 */
import type { MirrorTableHelpers } from '@/offline/mirror/createMirrorTableHelpers'
import type { RevisionedRow } from '@/offline/mirror/mirrorRevision'

export interface OnlineMutationHandle {
  clientUuid: string
  revision: number
}

type MutationTable<T extends RevisionedRow, S extends string> = Pick<
  MirrorTableHelpers<T, S>,
  'beginMutation' | 'applyIfCurrent' | 'upsertFromServer'
>

/** 請求送出前領版本憑證；這一列不在本機鏡像（或沒有 clientUuid）時回傳 null，回應時退回一般寫入。 */
export async function beginOnlineMutation<T extends RevisionedRow, S extends string>(
  table: MutationTable<T, S>,
  clientUuid: string | null | undefined,
): Promise<OnlineMutationHandle | null> {
  if (!clientUuid) return null
  const revision = await table.beginMutation(clientUuid)
  return revision === null ? null : { clientUuid, revision }
}

/**
 * 請求成功後寫回伺服器回應。有憑證就做 compare-and-set（過期或列已刪除就不寫）；
 * 沒有憑證（這一列原本不在鏡像）才直接整列寫入。回傳是否真的寫入。
 */
export async function applyOnlineResponse<T extends RevisionedRow, S extends string>(
  table: MutationTable<T, S>,
  handle: OnlineMutationHandle | null,
  record: T,
): Promise<boolean> {
  if (handle === null) {
    await table.upsertFromServer(record)
    return true
  }
  return (await table.applyIfCurrent(handle.clientUuid, handle.revision, record)) === 'applied'
}
