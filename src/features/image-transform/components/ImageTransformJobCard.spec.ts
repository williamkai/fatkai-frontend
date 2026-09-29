import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { createJob } from '../test/fixtures'
import ImageTransformJobCard from './ImageTransformJobCard.vue'

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  inheritAttrs: true,
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

function mountCard(): ReturnType<typeof mount> {
  return mount(ImageTransformJobCard, {
    props: { job: createJob({ id: 7 }) },
    global: {
      stubs: {
        BaseCard: BaseCardStub,
        ElTag: true,
        ImageTransformPicture: true,
      },
    },
  })
}

describe('ImageTransformJobCard', () => {
  it('L-053：卡片是可聚焦、可用鍵盤啟動的按鈕（role=button、tabindex=0、有名稱）', () => {
    const root = mountCard().get('[role="button"]')

    expect(root.attributes('tabindex')).toBe('0')
    expect(root.attributes('aria-label')).toContain('#7')
  })

  it('點擊、Enter、Space 都會 emit open 並帶 job id', async () => {
    const wrapper = mountCard()
    const root = wrapper.get('[role="button"]')

    await root.trigger('click')
    await root.trigger('keydown.enter')
    await root.trigger('keydown.space')

    expect(wrapper.emitted('open')).toEqual([[7], [7], [7]])
  })
})
