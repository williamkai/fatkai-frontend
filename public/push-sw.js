/**
 * Web Push 事件處理；透過 vite.config.ts 的 workbox.importScripts 掛進 generateSW 產生的 sw.js。
 * 純 classic script（非 ES module），不能用 import/export。
 */
self.addEventListener('push', (event) => {
  if (!event.data) return
  let payload
  try {
    payload = event.data.json()
  } catch {
    return
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      data: { url: payload.url || '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = event.notification.data && event.notification.data.url ? event.notification.data.url : '/'
  // 用完整 URL 建構、比對 pathname 是否精確相等，避免 /chat/1 誤判成 /chat/10 已經開著（字串
  // includes() 會有子字串誤判問題）。
  const targetPath = new URL(targetUrl, self.location.origin).pathname
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if (new URL(client.url).pathname === targetPath && 'focus' in client) {
          return client.focus()
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl)
      }
      return undefined
    }),
  )
})
