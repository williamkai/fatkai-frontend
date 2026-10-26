import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { Location } from '../types'
import FinalizedLocationSummary from './FinalizedLocationSummary.vue'

function createLocation(overrides: Partial<Location> = {}): Location {
  return {
    id: 1,
    name: '公園',
    address: null,
    note: null,
    image_url: null,
    image_file_id: null,
    map_url: null,
    ...overrides,
  }
}

describe('FinalizedLocationSummary', () => {
  it('location 為 null 時不渲染任何內容', () => {
    const wrapper = mount(FinalizedLocationSummary, { props: { location: null } })
    expect(wrapper.text()).toBe('')
  })

  it('僅有名稱時不顯示圖片／地址／地圖連結', () => {
    const wrapper = mount(FinalizedLocationSummary, { props: { location: createLocation() } })

    expect(wrapper.text()).toContain('公園')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('欄位齊全時顯示圖片、地址與地圖連結', () => {
    const location = createLocation({
      name: '海邊',
      address: '某路 1 號',
      image_url: 'https://example.com/img.jpg',
      map_url: 'https://maps.example.com/1',
    })
    const wrapper = mount(FinalizedLocationSummary, { props: { location } })

    expect(wrapper.text()).toContain('海邊')
    expect(wrapper.text()).toContain('某路 1 號')
    expect(wrapper.get('img').attributes('src')).toBe('https://example.com/img.jpg')
    expect(wrapper.find('a[href="https://maps.example.com/1"]').exists()).toBe(true)
    // 縮圖外層連結：點開看完整原圖
    expect(wrapper.get('a[href="https://example.com/img.jpg"]').attributes('target')).toBe('_blank')
  })

  it('map_url 非 http/https（javascript:）時不渲染地圖連結', () => {
    const location = createLocation({ map_url: 'javascript:alert(1)' })
    const wrapper = mount(FinalizedLocationSummary, { props: { location } })

    expect(wrapper.find('a').exists()).toBe(false)
  })
})
