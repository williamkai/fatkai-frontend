// src/core/utils/url.ts

export const API_BASE_URL = import.meta.env.DEV
  ? import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
  : (import.meta.env.VITE_API_BASE_URL ?? '')

export function resolveApiUrl(url: string | null | undefined): string {
  if (!url) return ''

  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  ) {
    return url
  }

  const base = API_BASE_URL.replace(/\/$/, '')
  const path = url.startsWith('/') ? url : `/${url}`

  return `${base}${path}`
}

/**
 * 把 API base URL 換成對應的 WebSocket URL（http→ws、https→wss），供 WS 端點使用。
 * `new WebSocket(url)` 只接受 ws:// 或 wss:// 開頭的 URL，不能直接沿用 http(s):// 的 API base，
 * 所以每個要開 WS 連線的地方（例如 useNoteComments.ts／useChatRoom.ts）都要先經過這個函式轉換。
 * 例：開發環境 API_BASE_URL = 'http://localhost:8000' → 回傳 'ws://localhost:8000/v1/notes/1/ws'。
 */
export function buildWebSocketUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/$/, '').replace(/^http/, 'ws')
  const suffix = path.startsWith('/') ? path : `/${path}`

  return `${base}${suffix}`
}
