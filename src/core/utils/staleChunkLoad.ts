/** 判斷是否為「部署後懶載入路由指向舊版已被覆蓋的 chunk 檔名」這類錯誤（見 M-OPS-01 code
 *  review）：PWA `registerType: 'autoUpdate'` 讓新 Service Worker 立刻接管已開啟的分頁，但分頁
 *  記憶體中尚未載入過的路由仍會對舊版雜湊檔名發 fetch；不同瀏覽器的錯誤訊息用詞不同，只能用
 *  關鍵字比對辨識這一類錯誤。 */
export function isStaleChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  return /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed/i.test(
    error.message,
  )
}
