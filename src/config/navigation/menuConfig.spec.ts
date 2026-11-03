import { describe, expect, it } from 'vitest'
import { createMenuTestRouter } from '@/router/test/menuTestRouter'
import { menuItemRegistry } from './menuConfig'

describe('menuItemRegistry', () => {
  const router = createMenuTestRouter()

  // 選單可見性讀的是 route meta；path 對不到路由時 meta 為空，項目會變成永遠可見。
  it.each(Object.values(menuItemRegistry).map((item) => [item.name, item.path]))(
    '%s（%s）對得到實際路由',
    (_name, path) => {
      expect(router.resolve(path).matched.length).toBeGreaterThan(0)
    },
  )
})
