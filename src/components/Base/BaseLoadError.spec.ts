import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import BaseLoadError from './BaseLoadError.vue'

describe('BaseLoadError', () => {
  it('顯示預設訊息，點擊重新載入會 emit retry', async () => {
    const wrapper = mount(BaseLoadError)

    expect(wrapper.text()).toContain('載入失敗')
    await wrapper.get('button').trigger('click')

    expect(wrapper.emitted('retry')).toHaveLength(1)
  })

  it('可自訂訊息', () => {
    const wrapper = mount(BaseLoadError, { props: { message: '自訂訊息' } })

    expect(wrapper.text()).toContain('自訂訊息')
  })
})
