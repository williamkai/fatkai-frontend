/**
 * 站點資訊：聯絡方式、域名、靜態圖檔路徑（無副作用）。
 */
/** 對外聯絡（關於頁、頁尾） */
export const SITE_CONTACT = {
  githubUrl: 'https://github.com/williamkai',
  email: 'williamkai@fatkai.idv.tw',
} as const

/** 站點域名（舊域公告、canonical 連結） */
export const SITE_DOMAIN = {
  legacyHost: 'fatkai.top',
  canonicalOrigin: 'https://fatkai.idv.tw',
} as const

/**
 * GitHub 標誌圖檔（請放 public/images/github.png，網址為 /images/github.png）
 * 換檔名或路徑時只改此常數即可。
 */
export const GITHUB_MARK_IMAGE_SRC = '/images/github.png' as const
