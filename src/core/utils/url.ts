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

/** 把 API base URL 換成對應的 WebSocket URL（http→ws、https→wss），供 WS 端點使用 */
export function buildWebSocketUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/$/, '').replace(/^http/, 'ws')
  const suffix = path.startsWith('/') ? path : `/${path}`

  return `${base}${suffix}`
}
