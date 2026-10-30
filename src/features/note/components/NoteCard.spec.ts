import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import type { NoteVisibilityState } from '../types'
import { createNoteListRead } from '../test/fixtures'
import NoteCard from './NoteCard.vue'

const RouterLinkStub = defineComponent({
  name: 'RouterLink',
  props: {
    to: { type: [String, Object], required: true },
  },
  setup(props, { slots }) {
    return () => h('a', { href: JSON.stringify(props.to) }, slots.default?.())
  },
})

const BaseCardStub = defineComponent({
  template: '<div><slot /></div>',
})

function mountCard(
  showDelete = true,
  visibility: NoteVisibilityState = 'public',
  options: { hideGuideTags?: boolean; tags?: string[] } = {},
): VueWrapper {
  return mount(NoteCard, {
    props: {
      note: createNoteListRead({
        title: '鍵盤筆記',
        cover_image_url: '/cover.png',
        tags: options.tags ?? ['一', '二', '三'],
        visibility,
      }),
      to: { name: 'NoteDetail', params: { id: 1 } },
      showDelete,
      hideGuideTags: options.hideGuideTags,
    },
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
        BaseCard: BaseCardStub,
        ElIcon: defineComponent({ template: '<span><slot /></span>' }),
        IEpDelete: true,
      },
    },
  })
}

describe('NoteCard', () => {
  it('顯示標題、公開狀態、封面替代文字與 tags', () => {
    const wrapper = mountCard()

    expect(wrapper.text()).toContain('鍵盤筆記')
    expect(wrapper.text()).toContain('公開')
    expect(wrapper.text()).toContain('#一')
    expect(wrapper.text()).toContain('...')
    expect(wrapper.get('img').attributes('alt')).toBe('鍵盤筆記封面')
  })

  it('hideGuideTags 時隱藏導覽內部標籤，其餘標籤與「...」判斷以可見標籤計算', () => {
    const tags = ['guide:DIET_LOG', '一', '二']

    const hidden = mountCard(true, 'public', { hideGuideTags: true, tags })
    const shown = mountCard(true, 'public', { tags })

    expect(hidden.text()).toContain('#一')
    expect(hidden.text()).not.toContain('guide:DIET_LOG')
    expect(hidden.text()).not.toContain('...')
    expect(shown.text()).toContain('#guide:DIET_LOG')
  })

  it('卡片是連到指定路由的真實連結，具備可辨識名稱（讓 ctrl/cmd+click 能原生開新分頁）', () => {
    const wrapper = mountCard()
    const link = wrapper.get('a')

    expect(link.attributes('href')).toBe(JSON.stringify({ name: 'NoteDetail', params: { id: 1 } }))
    expect(link.attributes('aria-label')).toBe('查看筆記：鍵盤筆記')
  })

  it('更新日期以台北曆日顯示（UTC 16:00 已是台北隔天）', () => {
    const wrapper = mount(NoteCard, {
      props: {
        note: createNoteListRead({ updated_at: '2026-07-25T16:30:00Z' }),
        to: { name: 'NoteDetail', params: { id: 1 } },
        showDelete: false,
      },
      global: { stubs: { RouterLink: RouterLinkStub, BaseCard: BaseCardStub } },
    })

    expect(wrapper.text()).toContain('2026-07-26')
  })

  it('刪除按鈕不在連結內（連結內含互動元素不合法），與連結同層', () => {
    const wrapper = mountCard()

    expect(wrapper.get('a').find('button').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="刪除筆記：鍵盤筆記"]').exists()).toBe(true)
  })

  it('刪除按鈕有明確名稱且只 emit delete', async () => {
    const wrapper = mountCard()

    await wrapper.get('button[aria-label="刪除筆記：鍵盤筆記"]').trigger('click')

    expect(wrapper.emitted('delete')?.[0]?.[0]).toMatchObject({
      title: '鍵盤筆記',
    })
  })

  it('公開列表可隱藏私人刪除操作', () => {
    const wrapper = mountCard(false)

    expect(wrapper.find('button[aria-label^="刪除筆記"]').exists()).toBe(false)
  })

  it.each([
    ['pending', '審核中'],
    ['rejected', '已駁回'],
  ] as const)('%s 狀態顯示徽章「%s」', (visibility, label) => {
    const wrapper = mountCard(true, visibility)

    expect(wrapper.text()).toContain(label)
  })

  it('私人筆記不顯示任何可見性徽章', () => {
    const wrapper = mountCard(true, 'private')

    expect(wrapper.text()).not.toContain('私人')
    expect(wrapper.text()).not.toContain('公開')
    expect(wrapper.text()).not.toContain('審核中')
    expect(wrapper.text()).not.toContain('已駁回')
  })
})
