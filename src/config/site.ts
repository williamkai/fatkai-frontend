/**
 * 站點資訊：聯絡方式、域名、靜態圖檔路徑（無副作用）。
 */
/** 對外聯絡（關於頁、頁尾） */
export const SITE_CONTACT = {
  githubUrl: 'https://github.com/williamkai',
  email: 'williamkai@fatkai.idv.tw',
} as const

/** 站點名稱與 SEO 預設文案（頁面標題、description、og 標籤） */
export const SITE_SEO = {
  siteName: 'Kai Studio',
  /** 路由未設定 meta.title 時的完整標題 */
  defaultTitle: 'Kai Studio | 個人飲食健身紀錄',
  defaultDescription: 'Kai Studio - 專屬於你的個人化數位整合平台，紀錄飲食、追蹤體態。',
  /** 相對於 canonicalOrigin 的 og:image 路徑（public/og-image.jpg） */
  ogImagePath: '/og-image.jpg',
} as const

/** 站點域名（舊域公告、canonical 連結、SEO 絕對網址） */
export const SITE_DOMAIN = {
  legacyHost: 'fatkai.top',
  canonicalOrigin: 'https://fatkai.idv.tw',
} as const

/**
 * GitHub 標誌圖檔（請放 public/images/github.png，網址為 /images/github.png）
 * 換檔名或路徑時只改此常數即可。
 */
export const GITHUB_MARK_IMAGE_SRC = '/images/github.png' as const
