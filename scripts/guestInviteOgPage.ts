/**
 * 訪客邀請頁（/date-invites/guest）專屬的 Open Graph 靜態頁。
 *
 * LINE 等社群爬蟲不執行 JavaScript，SPA 在執行期用 unhead 改 meta 對它們無效，
 * 因此 build 後以 dist/index.html 為樣板，只替換 <head> 中的 meta，另外輸出
 * dist/date-invites/guest.html（Cloudflare Pages／Netlify 會把它對應到 /date-invites/guest，
 * 且靜態檔案優先於 `/* /index.html 200` 的 SPA fallback）。<body> 與 script 與首頁完全相同，
 * 所以瀏覽器開啟後仍由 Vue Router 接手。token 在 hash，伺服器看不到，故內容為固定文字。
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'

const ORIGIN = 'https://fatkai.idv.tw'
const GUEST_PATH = '/date-invites/guest'
/** 預覽圖放在 public/og/date-invite-guest.jpg（1200x630） */
const OG_IMAGE_PATH = '/og/date-invite-guest.jpg'

const TITLE = '我們好像還不太熟'
const DESCRIPTION = '給你的一份小小邀請 ✉️'

/** 以 pattern 替換；找不到就丟錯，避免 index.html 改版後靜默產出錯誤的 meta。 */
function replaceOnce(html: string, pattern: RegExp, replacement: string): string {
  if (!pattern.test(html)) {
    throw new Error(
      `[guest-invite-og] index.html 找不到 ${pattern}，請同步更新 scripts/guestInviteOgPage.ts`,
    )
  }
  return html.replace(pattern, replacement)
}

export function buildGuestInviteHtml(indexHtml: string): string {
  const url = `${ORIGIN}${GUEST_PATH}`
  const image = `${ORIGIN}${OG_IMAGE_PATH}`
  let html = indexHtml

  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, `<title>${TITLE}</title>`)
  html = replaceOnce(
    html,
    /<meta\s+name="description"[\s\S]*?\/>/,
    `<meta name="description" content="${DESCRIPTION}" />`,
  )
  html = replaceOnce(
    html,
    /<link rel="canonical"[^>]*\/>/,
    `<link rel="canonical" href="${url}" />`,
  )
  html = replaceOnce(
    html,
    /<meta property="og:title"[\s\S]*?\/>/,
    `<meta property="og:title" content="${TITLE}" />`,
  )
  html = replaceOnce(
    html,
    /<meta\s+property="og:description"[\s\S]*?\/>/,
    `<meta property="og:description" content="${DESCRIPTION}" />`,
  )
  html = replaceOnce(
    html,
    /<meta property="og:url"[^>]*\/>/,
    `<meta property="og:url" content="${url}" />`,
  )
  // 首頁的 WebApplication JSON-LD 與邀請頁無關，移除
  html = replaceOnce(html, /\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, '')

  const extra = [
    `<meta property="og:image" content="${image}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${TITLE}" />`,
    `<meta name="twitter:description" content="${DESCRIPTION}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    '<meta name="robots" content="noindex" />',
  ].join('\n    ')

  // 原 og:image 整行換成新圖與其餘標籤
  return replaceOnce(html, /<meta property="og:image"[^>]*\/>/, extra)
}

/** build 完成後讀取 dist/index.html，輸出 dist/date-invites/guest.html。 */
export function guestInviteOgPlugin(): Plugin {
  let outDir = 'dist'
  return {
    name: 'guest-invite-og-page',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    async writeBundle() {
      const indexHtml = await readFile(join(outDir, 'index.html'), 'utf-8')
      const target = join(outDir, `${GUEST_PATH}.html`)
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, buildGuestInviteHtml(indexHtml), 'utf-8')
    },
  }
}
