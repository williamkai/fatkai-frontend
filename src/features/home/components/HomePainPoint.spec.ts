import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import HomePainPoint from './HomePainPoint.vue'

describe('HomePainPoint', () => {
  it('顯示開發者自述的開發初衷', () => {
    const wrapper = mount(HomePainPoint)

    expect(wrapper.text()).toContain('開發動機之一')
  })
})
