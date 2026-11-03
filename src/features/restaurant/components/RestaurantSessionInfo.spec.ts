import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { customerSession } from '../test/customerMenuFixtures'
import RestaurantSessionInfo from './RestaurantSessionInfo.vue'

afterEach(() => vi.useRealTimers())

describe('RestaurantSessionInfo', () => {
  it('顯示明天午餐、台北時間及截止日期（L3、L13）', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-02T16:30:00Z'))
    const wrapper = mount(RestaurantSessionInfo, { props: { session: customerSession } })
    expect(wrapper.text()).toContain('11月4日 (週三) 午餐')
    expect(wrapper.text()).toContain('明天')
    expect(wrapper.text()).toContain('11:30–13:30')
    expect(wrapper.text()).toContain('2026-11-04 10:30')
  })
  it('其他日期不顯示今天或明天標記', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-01T00:00:00Z'))
    const wrapper = mount(RestaurantSessionInfo, { props: { session: customerSession } })
    expect(wrapper.text()).not.toContain('今天')
    expect(wrapper.text()).not.toContain('明天')
  })
})
