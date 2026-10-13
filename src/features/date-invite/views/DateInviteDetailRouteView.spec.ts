import { mount } from '@vue/test-utils'
import { computed, defineComponent, h, reactive } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DateInviteDetailRouteView from './DateInviteDetailRouteView.vue'

const route = reactive({ params: { id: '1' } })
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('./DateInviteDetailView.vue', () => ({
  default: defineComponent({
    setup() {
      const id = computed(() => route.params.id)
      const initialId = id.value
      return () => h('div', { 'data-id': initialId })
    },
  }),
}))

describe('邀請路由邊界', () => {
  beforeEach(() => {
    route.params.id = '1'
  })
  it('無效 id 不掛載資料頁，參數更新會重新掛載正確資源', async () => {
    const view = mount(DateInviteDetailRouteView, { global: { stubs: { BaseEmptyState: true } } })
    expect(view.get('[data-id]').attributes('data-id')).toBe('1')
    route.params.id = '2'
    await view.vm.$nextTick()
    expect(view.get('[data-id]').attributes('data-id')).toBe('2')
    route.params.id = 'NaN'
    await view.vm.$nextTick()
    expect(view.find('[data-id]').exists()).toBe(false)
  })
})
