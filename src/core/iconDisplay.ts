/**
 * 圖示顯示輔助：判斷字串是否應以 `<img>` 載入（與 BasePageHeader、BaseEmptyState 等慣例一致）。
 * emoji 為一般字串；圖片為 http(s)、data:、/ 開頭（public）或常見副檔名。
 */
export function isIconImageUrlString(value: string | undefined): boolean {
  const s = value?.trim() ?? ''
  if (!s) return false
  return (
    /^(https?:\/\/|data:image\/|\/)/.test(s) ||
    /\.(png|jpg|jpeg|gif|svg|webp)$/i.test(s)
  )
}
