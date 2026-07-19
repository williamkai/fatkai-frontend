const baseUrl = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL.slice(0, -1)
  : import.meta.env.BASE_URL

/** Vditor 執行期資源由本專案 public/vditor 發布，不依賴第三方 CDN。 */
export const VDITOR_ASSET_CDN = baseUrl + '/vditor'
export const VDITOR_EMOJI_PATH = VDITOR_ASSET_CDN + '/dist/images/emoji'
