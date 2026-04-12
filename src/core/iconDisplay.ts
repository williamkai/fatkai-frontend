/**
 * 與 PageHeader / BaseEmptyState 等一致：emoji 為一般字串；圖片為 http(s)、data:、/ 開頭（public）或常見副檔名。
 */
export function isIconImageUrlString(value: string | undefined): boolean {
  const s = value?.trim() ?? ''
  if (!s) return false
  return (
    /^(https?:\/\/|data:image\/|\/)/.test(s) ||
    /\.(png|jpg|jpeg|gif|svg|webp)$/i.test(s)
  )
}
