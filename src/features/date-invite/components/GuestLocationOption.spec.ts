import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { GuestInviteLocation, Location } from '../types'
import GuestLocationOption from './GuestLocationOption.vue'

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

function createOption(overrides: Partial<GuestInviteLocation> = {}): GuestInviteLocation {
  return {
    id: 1,
    location: createLocation(),
    custom_message: null,
    ...overrides,
  }
}

describe('GuestLocationOption', () => {
  it('僅有名稱時不顯示圖片／地址／地圖連結／備註', () => {
    const wrapper = mount(GuestLocationOption, { props: { option: createOption() } })

    expect(wrapper.text()).toContain('公園')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('欄位齊全時顯示圖片、地址、地圖連結與備註', () => {
    const option = createOption({
      location: createLocation({
        name: '海邊',
        address: '某路 1 號',
        image_url: 'https://example.com/img.jpg',
        map_url: 'https://maps.example.com/1',
      }),
      custom_message: '記得帶外套',
    })
    const wrapper = mount(GuestLocationOption, { props: { option } })

    expect(wrapper.text()).toContain('海邊')
    expect(wrapper.text()).toContain('某路 1 號')
    expect(wrapper.text()).toContain('記得帶外套')

    const img = wrapper.get('img')
    expect(img.attributes('src')).toBe('https://example.com/img.jpg')

    const link = wrapper.get('a[href="https://maps.example.com/1"]')
    expect(link.attributes('target')).toBe('_blank')

    // 縮圖外層連結：點開看完整原圖
    expect(wrapper.get('a[href="https://example.com/img.jpg"]').attributes('target')).toBe('_blank')
  })

  it('map_url 非 http/https（javascript:）時不渲染地圖連結', () => {
    const option = createOption({
      location: createLocation({ map_url: 'javascript:alert(1)' }),
    })
    const wrapper = mount(GuestLocationOption, { props: { option } })

    expect(wrapper.find('a').exists()).toBe(false)
  })
})
