import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { describe, expect, it } from 'vitest'
import { createNoteListRead } from '../test/fixtures'
import NoteCard from './NoteCard.vue'

const BaseCardStub = defineComponent({
  template: '<div><slot /></div>',
})

function mountCard(showDelete = true): VueWrapper {
  return mount(NoteCard, {
    props: {
      note: createNoteListRead({
        title: '鍵盤筆記',
        cover_image_url: '/cover.png',
        tags: ['一', '二', '三'],
        visibility: 'public',
      }),
      showDelete,
    },
    global: {
      stubs: {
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

  it.each(['click', 'keydown.enter', 'keydown.space'])(
    '卡片可用 %s 開啟詳情',
    async (eventName) => {
      const wrapper = mountCard()
      const card = wrapper.get('[role="button"]')

      await card.trigger(eventName)

      expect(wrapper.emitted('click')).toHaveLength(1)
      expect(card.attributes('tabindex')).toBe('0')
      expect(card.attributes('aria-label')).toBe('查看筆記：鍵盤筆記')
    },
  )

  it('刪除按鈕有明確名稱、只 emit delete 且不觸發卡片 click', async () => {
    const wrapper = mountCard()

    await wrapper.get('button[aria-label="刪除筆記：鍵盤筆記"]').trigger('click')

    expect(wrapper.emitted('delete')?.[0]?.[0]).toMatchObject({
      title: '鍵盤筆記',
    })
    expect(wrapper.emitted('click')).toBeUndefined()
  })

  it('公開列表可隱藏私人刪除操作', () => {
    const wrapper = mountCard(false)

    expect(wrapper.find('button[aria-label^="刪除筆記"]').exists()).toBe(false)
  })
})
