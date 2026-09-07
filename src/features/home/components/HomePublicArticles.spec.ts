import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { PUBLIC_ARTICLE_TAGS } from '@/features/note/constants/publicArticleTags'
import HomePublicArticles from './HomePublicArticles.vue'

describe('HomePublicArticles', () => {
  it('依 PUBLIC_ARTICLE_TAGS 產生帶 tag 查詢字串的標籤連結，並附一個看全部文章連結', () => {
    const wrapper = mount(HomePublicArticles, {
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    const links = wrapper.findAllComponents(RouterLinkStub)
    const tagLinks = links.filter(
      (link) =>
        (link.props('to') as { name: string })?.name === 'PublicNoteList' &&
        (link.props('to') as { query?: object }).query,
    )

    expect(tagLinks).toHaveLength(PUBLIC_ARTICLE_TAGS.length)
    PUBLIC_ARTICLE_TAGS.forEach((item, index) => {
      expect(tagLinks[index]?.props('to')).toEqual({
        name: 'PublicNoteList',
        query: { tag: item.tag },
      })
      expect(tagLinks[index]?.text()).toContain(item.label)
    })

    const viewAllLink = links.find(
      (link) =>
        (link.props('to') as { name: string })?.name === 'PublicNoteList' &&
        !('query' in (link.props('to') as object)),
    )
    expect(viewAllLink?.text()).toContain('看全部文章')
  })
})
