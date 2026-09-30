/**
 * 鏡像列的「本機版本」（localRevision）：每次使用者意圖造成的本機寫入（建立／編輯／刪除草稿）都 +1。
 *
 * 用途是 compare-and-set：推送或線上直送送出當下記下列的版本，等 API 回應回來時只在版本仍相符才把
 * 伺服器回應寫回；版本不符代表等待期間使用者又改過這一列，成功回應只能帶入伺服器 id、不能蓋掉較新的
 * 本機內容（M-003、M-013、M-014）。
 *
 * 欄位是選填且不建索引：舊資料沒有這個欄位一律視為 0，不需要升 Dexie schema 版本。
 */
export interface RevisionedRow {
  localRevision?: number
}

/** 舊資料沒有 localRevision，視為 0 */
export function currentRevision(row: RevisionedRow | null | undefined): number {
  return row?.localRevision ?? 0
}

/** 下一個本機版本：給「使用者意圖造成的本機寫入」使用，推送／拉取的狀態回寫不要 bump。 */
export function nextRevision(row: RevisionedRow | null | undefined): number {
  return currentRevision(row) + 1
}
