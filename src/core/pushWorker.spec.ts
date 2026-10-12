import pushWorkerSource from '../../public/push-sw.js?raw'
import { describe, expect, it, vi } from 'vitest'

describe('推播通知導向', () => {
  it.each(['https://evil.example/path', 'javascript:alert(1)', 'https://[invalid'])(
    '拒絕不同來源或無效網址 %s',
    async (url: string) => {
      const callbacks = new Map<string, (event: unknown) => void>()
      const openWindow = vi.fn().mockResolvedValue(undefined)
      const tasks: Promise<unknown>[] = []
      new Function('self', 'URL', pushWorkerSource)(
        {
          location: { origin: 'https://kai.example' },
          addEventListener: (name: string, callback: (event: unknown) => void): void => {
            callbacks.set(name, callback)
          },
          clients: { matchAll: async (): Promise<unknown[]> => [], openWindow },
        },
        URL,
      )
      callbacks.get('notificationclick')?.({
        notification: { close: vi.fn(), data: { url } },
        waitUntil: (task: Promise<unknown>): void => {
          tasks.push(task)
        },
      })
      await Promise.all(tasks)
      expect(openWindow).toHaveBeenCalledWith('https://kai.example/')
    },
  )
})
