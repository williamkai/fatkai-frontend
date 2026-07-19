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
