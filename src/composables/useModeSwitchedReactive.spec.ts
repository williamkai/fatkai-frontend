import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'

import { useModeSwitchedReactive } from './useModeSwitchedReactive'

describe('useModeSwitchedReactive', () => {
  it('依 useFirst() 目前值讀寫轉發到對應的底層物件', () => {
    const first = reactive({ keyword: 'a', page: 1 })
    const second = reactive({ keyword: 'b', page: 2 })
    const useFirst = true

    const proxy = useModeSwitchedReactive(() => useFirst, first, second)

    expect(proxy.keyword).toBe('a')
    proxy.keyword = 'changed-a'
    expect(first.keyword).toBe('changed-a')
    expect(second.keyword).toBe('b')
  })

  it('模式切換後（模擬 refresh token 換回不同模組權限），讀寫立即改轉發到另一個物件', () => {
    const first = reactive({ keyword: 'a' })
    const second = reactive({ keyword: 'b' })
    let useFirst = true

    const proxy = useModeSwitchedReactive(() => useFirst, first, second)

    expect(proxy.keyword).toBe('a')

    useFirst = false

    expect(proxy.keyword).toBe('b')
    proxy.keyword = 'changed-b'
    expect(second.keyword).toBe('changed-b')
    expect(first.keyword).toBe('a')
  })

  it('回傳的參照本身穩定不變，不會因模式切換而換掉物件身分', () => {
    const first = reactive({ keyword: 'a' })
    const second = reactive({ keyword: 'b' })
    let useFirst = true

    const proxy = useModeSwitchedReactive(() => useFirst, first, second)
    const sameProxy = proxy

    useFirst = false

    expect(proxy).toBe(sameProxy)
    expect(proxy.keyword).toBe('b')
  })
})
