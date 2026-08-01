/**
 * Local-Only 資料沒有真正的伺服器 id，但畫面（AccountItem.id、TransactionItem.account_id 等）
 * 都是以 number 表示身分。這裡用 clientUuid 的確定性雜湊產生穩定的負數合成 id——同一個
 * clientUuid 不管在哪個 composable 算，永遠得到同一個數字，讓交易畫面能用 account_id 對到
 * 正確的本機帳戶，不需要靠陣列順序（陣列順序在不同 composable 實例間不保證一致，太脆弱）。
 * 負數是為了跟真正的伺服器 id（一律正整數）在視覺上/邏輯上明確區分。
 */
export function localIdFromClientUuid(clientUuid: string): number {
  let hash = 0
  for (let i = 0; i < clientUuid.length; i += 1) {
    hash = (hash * 31 + clientUuid.charCodeAt(i)) | 0
  }
  const positive = Math.abs(hash) % 2147483647
  return -(positive + 1)
}
