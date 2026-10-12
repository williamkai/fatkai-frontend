/**
 * 僅允許 http/https 的連結；其他 scheme（javascript:、data: 等）或無法解析者回傳 undefined。
 * 用於綁定 :href 前過濾使用者輸入的 map_url。
 */
export function safeHttpUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined
  try {
    const parsed = new URL(url.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : undefined
  } catch {
    return undefined
  }
}
