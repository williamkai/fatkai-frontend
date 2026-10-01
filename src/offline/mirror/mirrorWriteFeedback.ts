/**
 * 伺服器端的異動（建立／更新／刪除）已經成功，只剩「把結果寫回本機鏡像」這一步時，這一步失敗
 * （例如 IndexedDB 配額不足、Dexie reject）不能讓整個操作回報失敗：使用者會以為沒存成功而重送，
 * 造成重複建立，或表單／對話框卡在失敗狀態（M-013）。
 *
 * 這裡把「鏡像寫回」包成獨立結果：失敗只記錄並明確提示「已儲存、本機資料稍後同步後才會更新」，
 * 原操作仍視為成功；本機鏡像下一次 pull 會收斂成伺服器狀態。
 */
export const MIRROR_WRITE_FAILED_MESSAGE = '已儲存，但本機資料尚未更新，稍後同步後會顯示'

/** 回傳鏡像寫回是否成功；失敗時已顯示提示，呼叫端不需要再處理。 */
export async function writeMirrorAfterRemoteSuccess(
  write: () => Promise<unknown>,
): Promise<boolean> {
  try {
    await write()
    return true
  } catch (error) {
    console.warn('[mirror] 伺服器已完成，但本機鏡像寫入失敗', error)
    ElMessage.warning(MIRROR_WRITE_FAILED_MESSAGE)
    return false
  }
}
