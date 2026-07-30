import { enableAutoUnmount, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, type PropType } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BottomNavSheet, { type BottomNavSheetAction } from './BottomNavSheet.vue'

interface SheetProps {
  visible: boolean
  title: string
  items: Array<{ name: string; path: string }>
  actions?: BottomNavSheetAction[]
}

enableAutoUnmount(afterEach)

const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  props: {
    to: {
      type: [String, Object] as PropType<string | Record<string, unknown>>,
      required: true,
    },
  },
  setup(props, { attrs, slots }) {
    return () => h('a', { ...attrs, href: String(props.to) }, slots.default?.())
  },
})

function mountSheet(props: SheetProps): ReturnType<typeof mount> {
  return mount(BottomNavSheet, {
    props,
    attachTo: document.body,
    global: { stubs: { RouterLink: RouterLinkStub } },
  })
}

function click(selector: string): void {
  const el = document.body.querySelector<HTMLElement>(selector)
  if (!el) throw new Error(`not found: ${selector}`)
  el.click()
}

describe('BottomNavSheet', () => {
  it('visible 為 false 時不渲染內容', () => {
    mountSheet({ visible: false, title: '更多', items: [] })

    expect(document.body.querySelector('h3')).toBeNull()
  })

  it('渲染 items 連結，點擊會觸發 close', async () => {
    const wrapper = mountSheet({
      visible: true,
      title: '紀錄',
      items: [{ name: '飲食紀錄', path: '/diet-log' }],
    })

    expect(document.body.querySelector('h3')?.textContent).toBe('紀錄')
    click('a[href="/diet-log"]')
    await nextTick()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('點擊 action 按鈕會先 close 再執行 handler', async () => {
    const handler = vi.fn()
    const wrapper = mountSheet({
      visible: true,
      title: '更多',
      items: [],
      actions: [{ name: '登出', handler, tone: 'danger' }],
    })

    click('button')
    await nextTick()

    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('點擊背景遮罩會觸發 close', async () => {
    const wrapper = mountSheet({ visible: true, title: '更多', items: [] })

    click('.bg-black\\/40')
    await nextTick()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
